import { sql } from "drizzle-orm";

const REFERRAL_CODE = /^[a-z0-9]{4,32}$/;
const REFERRAL_CODE_CONSTRAINT = "profile_ref_code_unique";
const INSERT_ATTEMPTS = 5;
const REFERRAL_CHANNELS = Object.freeze(["linkedin", "whatsapp", "copy", "native", "card"]);

export function isValidReferralCode(code) {
  return typeof code === "string" && REFERRAL_CODE.test(code);
}

export function normalizeReferralChannel(channel) {
  return REFERRAL_CHANNELS.includes(channel) ? channel : null;
}

export function preserveReferralCode(existingColumn) {
  return sql`coalesce(${existingColumn}, excluded."refCode")`;
}

export function generateReferralCode() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function resolveReferrer(code, lookup, referredUserId = null) {
  if (!isValidReferralCode(code)) return null;
  const referrerId = await lookup(code);
  if (typeof referrerId !== "string" || !referrerId || referrerId === referredUserId) return null;
  return referrerId;
}

async function resolveStoredReferrer(id, lookup, referredUserId) {
  if (typeof id !== "string" || !id || id === referredUserId) return null;
  return (await lookup(id)) === id ? id : null;
}

export async function selectReferralAttribution({
  userId,
  source,
  userReferrerId,
  profileReferrerId,
  storedChannel,
  code,
  channel,
  fallbackSource = "direct",
  lookupById,
  lookupByCode,
}) {
  const userReferrer = await resolveStoredReferrer(userReferrerId, lookupById, userId);
  const profileReferrer = userReferrer
    ? null
    : await resolveStoredReferrer(profileReferrerId, lookupById, userId);
  const persistedReferrer = userReferrer || profileReferrer;

  if (persistedReferrer) {
    return {
      source: source || "referral",
      referredBy: persistedReferrer,
      referralChannel: normalizeReferralChannel(storedChannel),
      fromCookie: false,
      persisted: true,
    };
  }

  if (source) {
    return { source, referredBy: null, referralChannel: null, fromCookie: false, persisted: false };
  }

  const referredBy = await resolveReferrer(code, lookupByCode, userId);
  return {
    source: referredBy ? "referral" : fallbackSource || "direct",
    referredBy,
    referralChannel: referredBy ? normalizeReferralChannel(channel) : null,
    fromCookie: Boolean(referredBy),
    persisted: false,
  };
}

export async function captureReferralAttribution(input) {
  const proposal = await selectReferralAttribution(input);
  const user = await input.claim(proposal) || await input.read();
  return { proposal, user };
}

export async function reconcileReferralAttribution({ userId, user, profileReferrerId, lookupById, update, read }) {
  let current = user;
  for (let attempt = 0; attempt < 3; attempt++) {
    const referredBy = await resolveStoredReferrer(current.referredBy, lookupById, userId)
      || await resolveStoredReferrer(profileReferrerId, lookupById, userId);
    const referralChannel = referredBy ? normalizeReferralChannel(current.referralChannel) : null;
    if (current.referredBy === referredBy && current.referralChannel === referralChannel) {
      return { user: current, referredBy };
    }
    const corrected = await update(current, referredBy, referralChannel);
    if (corrected) return { user: corrected, referredBy };
    current = await read();
    if (!current) throw new Error("Could not reload referral attribution");
    if (attempt === 2) throw new Error("Could not reconcile referral attribution");
  }
  throw new Error("Could not reconcile referral attribution");
}

export async function completeProfileOnce(claim, onComplete) {
  if (!await claim()) return false;
  await onComplete();
  return true;
}

function isReferralCodeConflict(error) {
  const seen = new Set();
  for (let current = error; current && !seen.has(current); current = current.cause) {
    seen.add(current);
    if (current.code === "23505" && current.constraint === REFERRAL_CODE_CONSTRAINT) return true;
  }
  return false;
}

export async function insertWithUniqueReferralCode(insert, generate = generateReferralCode) {
  for (let attempt = 0; attempt < INSERT_ATTEMPTS; attempt++) {
    const code = generate();
    if (!isValidReferralCode(code)) throw new Error("Referral code generator returned an invalid code");
    try {
      await insert(code);
      return code;
    } catch (error) {
      if (!isReferralCodeConflict(error)) throw error;
    }
  }
  throw new Error("Could not allocate a unique referral code after five attempts");
}
