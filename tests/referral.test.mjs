import assert from "node:assert/strict";
import { PgDialect } from "drizzle-orm/pg-core";
import { profiles } from "../schema.js";
import {
  captureReferralAttribution,
  completeProfileOnce,
  generateReferralCode,
  insertWithUniqueReferralCode,
  isValidReferralCode,
  normalizeReferralChannel,
  preserveReferralCode,
  reconcileReferralAttribution,
  resolveReferrer,
  selectReferralAttribution,
} from "../lib/referral.js";
import { shouldForwardToPostHog } from "../lib/posthog.js";
import { sharingReport } from "../lib/growthLoop.js";

let passed = 0;
const test = async (name, run) => {
  await run();
  passed++;
  console.log("PASS " + name);
};

await test("accepts existing and new referral code shapes", () => {
  assert.equal(isValidReferralCode("a1b2c3"), true);
  assert.equal(isValidReferralCode("ab".repeat(16)), true);
  assert.match(generateReferralCode(), /^[a-f0-9]{32}$/);
});

await test("rejects malformed, uppercase and oversized codes", () => {
  for (const code of ["", "abc", "ABCDEF", "contains-dash", "a".repeat(33), null]) {
    assert.equal(isValidReferralCode(code), false);
  }
});

await test("resolves only existing, non-self referrers", async () => {
  let lookups = 0;
  const lookup = async (code) => {
    lookups++;
    return code === "valid1" ? "referrer-id" : null;
  };
  assert.equal(await resolveReferrer("valid1", lookup, "new-user"), "referrer-id");
  assert.equal(await resolveReferrer("missing", lookup, "new-user"), null);
  assert.equal(await resolveReferrer("valid1", lookup, "referrer-id"), null);
  assert.equal(await resolveReferrer("bad!", lookup, "new-user"), null);
  assert.equal(lookups, 3, "malformed code must not reach the lookup");
});

await test("accepts only known referral channels", () => {
  for (const channel of ["linkedin", "whatsapp", "copy", "native", "card"]) {
    assert.equal(normalizeReferralChannel(channel), channel);
  }
  for (const channel of ["email", "facebook", "LinkedIn", "", null, undefined]) {
    assert.equal(normalizeReferralChannel(channel), null);
  }
});

await test("preserves an existing referral code in concurrent upserts", () => {
  const generated = new PgDialect().sqlToQuery(preserveReferralCode(profiles.refCode)).sql;
  assert.equal(generated, 'coalesce("profile"."refCode", excluded."refCode")');
});

await test("keeps a validated stored referrer ahead of later cookies", async () => {
  const lookupById = async (id) => ["referrer-a", "referrer-b"].includes(id) ? id : null;
  const lookupByCode = async (code) => code === "codeb" ? "referrer-b" : null;
  const result = await selectReferralAttribution({
    userId: "new-user",
    source: "referral",
    userReferrerId: "referrer-a",
    profileReferrerId: "referrer-b",
    storedChannel: "linkedin",
    code: "codeb",
    channel: "whatsapp",
    lookupById,
    lookupByCode,
  });
  assert.deepEqual(
    { source: result.source, referredBy: result.referredBy, referralChannel: result.referralChannel, fromCookie: result.fromCookie },
    { source: "referral", referredBy: "referrer-a", referralChannel: "linkedin", fromCookie: false },
  );
});

await test("recovers a validated profile referrer without accepting a later channel", async () => {
  const result = await selectReferralAttribution({
    userId: "new-user",
    source: "direct",
    userReferrerId: null,
    profileReferrerId: "referrer-a",
    storedChannel: "invalid",
    code: "codeb",
    channel: "whatsapp",
    lookupById: async (id) => id === "referrer-a" ? id : null,
    lookupByCode: async () => "referrer-b",
  });
  assert.equal(result.source, "direct");
  assert.equal(result.referredBy, "referrer-a");
  assert.equal(result.referralChannel, null);
  assert.equal(result.fromCookie, false);
});

await test("reconciles the user and profile attribution to one validated referrer", async () => {
  const state = { source: "direct", referredBy: null, referralChannel: "whatsapp" };
  const result = await reconcileReferralAttribution({
    userId: "new-user",
    user: { ...state },
    profileReferrerId: "referrer-a",
    lookupById: async (id) => id === "referrer-a" ? id : null,
    update: async (current, referredBy, referralChannel) => {
      if (state.referredBy !== current.referredBy) return null;
      Object.assign(state, { referredBy, referralChannel });
      return { ...state };
    },
    read: async () => ({ ...state }),
  });
  assert.equal(result.referredBy, "referrer-a");
  assert.equal(result.user.referredBy, "referrer-a");
  assert.equal(result.user.referralChannel, "whatsapp");
});

await test("ignores referral cookies after a first-touch source is stored", async () => {
  const result = await selectReferralAttribution({
    userId: "new-user",
    source: "direct",
    userReferrerId: null,
    profileReferrerId: null,
    code: "codeb",
    channel: "whatsapp",
    lookupById: async () => null,
    lookupByCode: async () => "referrer-b",
  });
  assert.equal(result.source, "direct");
  assert.equal(result.referredBy, null);
  assert.equal(result.referralChannel, null);
});

await test("accepts a valid initial code but drops an invalid channel", async () => {
  const result = await selectReferralAttribution({
    userId: "new-user",
    source: null,
    userReferrerId: null,
    profileReferrerId: null,
    code: "codeb",
    channel: "unexpected",
    fallbackSource: "direct",
    lookupById: async () => null,
    lookupByCode: async (code) => code === "codeb" ? "referrer-b" : null,
  });
  assert.equal(result.source, "referral");
  assert.equal(result.referredBy, "referrer-b");
  assert.equal(result.referralChannel, null);
  assert.equal(result.fromCookie, true);
});

await test("concurrent first-touch claims preserve one consistent referrer", async () => {
  const state = { source: null, referredBy: null, referralChannel: null };
  const referrers = { codea: "referrer-a", codeb: "referrer-b" };
  const save = (code, channel) => captureReferralAttribution({
    userId: "new-user",
    source: null,
    userReferrerId: null,
    profileReferrerId: null,
    code,
    channel,
    lookupById: async () => null,
    lookupByCode: async (value) => referrers[value] || null,
    claim: async (proposal) => {
      await Promise.resolve();
      if (state.source === null) Object.assign(state, proposal);
      return state.source === proposal.source && state.referredBy === proposal.referredBy
        ? { ...state }
        : null;
    },
    read: async () => ({ ...state }),
  });
  const [a, b] = await Promise.all([save("codea", "linkedin"), save("codeb", "whatsapp")]);
  assert.ok(["referrer-a", "referrer-b"].includes(state.referredBy));
  assert.equal(a.user.referredBy, state.referredBy);
  assert.equal(b.user.referredBy, state.referredBy);
  assert.equal(a.user.referralChannel, b.user.referralChannel);
});

await test("concurrent completion claims emit the completion credit once", async () => {
  let ageOk = false, credits = 0;
  const save = () => completeProfileOnce(async () => {
    await Promise.resolve();
    if (ageOk) return false;
    ageOk = true;
    return true;
  }, async () => { credits++; });
  const results = await Promise.all(Array.from({ length: 8 }, save));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(credits, 1);
});

await test("keeps referral-specific events local instead of forwarding member IDs", () => {
  for (const event of ["ref_visit", "referral_completed", "referral_shared", "invite_shared", "card_shared", "share_published"]) {
    assert.equal(shouldForwardToPostHog(event), false);
  }
  assert.equal(shouldForwardToPostHog("profile_completed"), true);
});

await test("filters share, visit and referral-conversion reports to canonical accounts", async () => {
  const statements = [];
  const query = async (strings) => {
    const statement = strings.join("");
    statements.push(statement);
    return statement.includes("from story")
      ? [{ pending: 0, approved: 0, published: 0, spotlights: 0, total: 0 }]
      : [];
  };
  await sharingReport(query);
  const shareQueries = statements.filter((statement) => /\bfrom share\b/i.test(statement));
  assert.equal(shareQueries.length, 2);
  assert.ok(shareQueries.every((statement) => /join real_account/i.test(statement)));
  assert.match(statements.find((statement) => /\bfrom referral_visit\b/i.test(statement)), /join real_account/i);
  assert.match(statements.find((statement) => /\bfrom real_account ra\b/i.test(statement)), /join real_account r on r\.id = ra\."referredBy"/i);
});

await test("retries a colliding insert and returns the unique code", async () => {
  const existing = new Set(["collision"]);
  const candidates = ["collision", "unique1"];
  let attempts = 0;
  const code = await insertWithUniqueReferralCode(async (candidate) => {
    attempts++;
    if (existing.has(candidate)) {
      const error = new Error("duplicate referral code");
      error.code = "23505";
      error.constraint = "profile_ref_code_unique";
      throw error;
    }
    existing.add(candidate);
  }, () => candidates.shift());

  assert.equal(code, "unique1");
  assert.equal(attempts, 2);
  assert.equal(existing.has("unique1"), true);
});

await test("does not retry unrelated database errors", async () => {
  let attempts = 0;
  const error = Object.assign(new Error("other unique constraint"), {
    code: "23505",
    constraint: "profile_pkey",
  });
  await assert.rejects(
    insertWithUniqueReferralCode(async () => {
      attempts++;
      throw error;
    }, () => "candidate"),
    error,
  );
  assert.equal(attempts, 1);
});

await test("fails explicitly after repeated code collisions", async () => {
  const error = Object.assign(new Error("duplicate referral code"), {
    code: "23505",
    constraint: "profile_ref_code_unique",
  });
  let attempts = 0;
  await assert.rejects(
    insertWithUniqueReferralCode(async () => {
      attempts++;
      throw error;
    }, () => "collision"),
    /Could not allocate a unique referral code after five attempts/,
  );
  assert.equal(attempts, 5);
});

console.log(`\n${passed} referral tests passed`);
