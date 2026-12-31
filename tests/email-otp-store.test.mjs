import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";
import {
  createEmailOtpStore,
  EMAIL_OTP_ATTEMPT_LIMIT,
  EMAIL_OTP_REQUEST_LIMIT,
  requestEmailCode,
} from "../lib/emailOtp.js";

const pg = new PGlite();
const migration = fs.readFileSync(new URL("../migrations/kave11-email-otp.sql", import.meta.url), "utf8");
await pg.exec(migration);
const client = (strings, ...values) => {
  const query = strings.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, "");
  return pg.query(query, values).then((result) => result.rows);
};
const store = createEmailOtpStore(client);

test("concurrent issuance sends only one code and the request window expires with the code", async () => {
  let sends = 0;
  const [first, second] = await Promise.all([
    requestEmailCode({
      email: "issue@example.org", secret: "test-secret", store,
      generateCode: () => "123456", send: async () => { sends++; return true; },
    }),
    requestEmailCode({
      email: "issue@example.org", secret: "test-secret", store,
      generateCode: () => "654321", send: async () => { sends++; return true; },
    }),
  ]);
  assert.equal([first, second].filter((result) => result.accepted).length, EMAIL_OTP_REQUEST_LIMIT);
  assert.equal([first, second].filter((result) => result.sent).length, EMAIL_OTP_REQUEST_LIMIT);
  assert.equal(sends, EMAIL_OTP_REQUEST_LIMIT);

  await pg.query(`update "emailOtp" set "windowStartedAt" = now() - interval '16 minutes' where email = $1`, ["issue@example.org"]);
  assert.equal(await store.issue("issue@example.org", "fresh-hash"), true);
  const [row] = await pg.query(`select "requestCount", "codeHash" from "emailOtp" where email = $1`, ["issue@example.org"]).then((r) => r.rows);
  assert.equal(row.requestCount, 1);
  assert.equal(row.codeHash, "fresh-hash");
});

test("database store consumes a code once, tracks bad attempts, and rejects expired codes", async () => {
  await store.issue("verify@example.org", "correct-hash");
  const results = await Promise.all([
    store.consume("verify@example.org", "correct-hash"),
    store.consume("verify@example.org", "correct-hash"),
  ]);
  assert.equal(results.filter(Boolean).length, 1);

  await store.issue("attempts@example.org", "correct-hash");
  for (let attempt = 0; attempt < EMAIL_OTP_ATTEMPT_LIMIT - 2; attempt++) {
    assert.equal(await store.consume("attempts@example.org", "wrong-hash"), false);
  }
  const concurrentFailures = await Promise.all([
    store.consume("attempts@example.org", "wrong-hash"),
    store.consume("attempts@example.org", "wrong-hash"),
    store.consume("attempts@example.org", "wrong-hash"),
  ]);
  assert.equal(concurrentFailures.every((result) => result === false), true);
  const [locked] = await pg.query(`select attempts, "codeHash" from "emailOtp" where email = $1`, ["attempts@example.org"]).then((r) => r.rows);
  assert.equal(locked.attempts, EMAIL_OTP_ATTEMPT_LIMIT);
  assert.equal(locked.codeHash, null);
  await pg.query(`update "emailOtp" set "windowStartedAt" = now() - interval '11 minutes' where email = $1`, ["attempts@example.org"]);
  assert.equal(await store.issue("attempts@example.org", "replacement-hash"), false);

  await pg.query(`update "emailOtp" set "attemptWindowStartedAt" = now() - interval '25 hours' where email = $1`, ["attempts@example.org"]);
  assert.equal(await store.issue("attempts@example.org", "after-window-hash"), true);
  const [reset] = await pg.query(`select attempts from "emailOtp" where email = $1`, ["attempts@example.org"]).then((r) => r.rows);
  assert.equal(reset.attempts, 0);

  await store.issue("expired@example.org", "expired-hash");
  await pg.query(`update "emailOtp" set "expiresAt" = now() - interval '1 minute' where email = $1`, ["expired@example.org"]);
  assert.equal(await store.consume("expired@example.org", "expired-hash"), false);
});
