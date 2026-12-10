import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMAIL_OTP_ATTEMPT_LIMIT,
  EMAIL_OTP_ATTEMPT_WINDOW_HOURS,
  EMAIL_OTP_REQUEST_LIMIT,
  EMAIL_OTP_REQUEST_WINDOW_MINUTES,
  EMAIL_OTP_TTL_MINUTES,
  generateEmailCode,
  hashEmailCode,
  requestEmailCode,
  verifyEmailCode,
} from "../lib/emailOtp.js";

const EMAIL = "member@example.org";
const SECRET = "test-only-auth-secret";
const MINUTE = 60_000;

test("generates six numeric digits and binds hashes to email and secret", () => {
  const code = generateEmailCode();
  assert.match(code, /^\d{6}$/);
  assert.notEqual(hashEmailCode(EMAIL, code, SECRET), hashEmailCode("other@example.org", code, SECRET));
  assert.notEqual(hashEmailCode(EMAIL, code, SECRET), hashEmailCode(EMAIL, code, "different-secret"));
});

function memoryStore() {
  const rows = new Map();
  let now = 0;
  return {
    rows,
    setNow(value) { now = value; },
    async issue(email, codeHash) {
      const row = rows.get(email);
      if (row && now - row.windowStartedAt < EMAIL_OTP_REQUEST_WINDOW_MINUTES * MINUTE) return false;
      const reset = !row || now - row.attemptWindowStartedAt >= EMAIL_OTP_ATTEMPT_WINDOW_HOURS * 60 * MINUTE;
      if (!reset && row.attempts >= EMAIL_OTP_ATTEMPT_LIMIT) return false;
      rows.set(email, {
        codeHash,
        expiresAt: now + EMAIL_OTP_TTL_MINUTES * MINUTE,
        windowStartedAt: now,
        requestCount: 1,
        attemptWindowStartedAt: reset ? now : row.attemptWindowStartedAt,
        attempts: reset ? 0 : row.attempts,
        consumedAt: null,
      });
      return true;
    },
    async invalidate(email, codeHash) {
      const row = rows.get(email);
      if (row?.codeHash === codeHash) row.codeHash = null;
    },
    async consume(email, codeHash) {
      const row = rows.get(email);
      if (!row?.codeHash || now >= row.expiresAt || row.attempts >= EMAIL_OTP_ATTEMPT_LIMIT) return false;
      if (codeHash && row.codeHash === codeHash) {
        row.codeHash = null;
        row.consumedAt = now;
        return true;
      }
      row.attempts++;
      if (row.attempts >= EMAIL_OTP_ATTEMPT_LIMIT) row.codeHash = null;
      return false;
    },
  };
}

test("stores an HMAC hash, sends a six-digit code, and verifies successfully", async () => {
  const store = memoryStore();
  let delivered;
  await requestEmailCode({
    email: EMAIL,
    secret: SECRET,
    store,
    generateCode: () => "004281",
    send: async (code) => { delivered = code; return true; },
  });

  assert.equal(delivered, "004281");
  assert.match(delivered, /^\d{6}$/);
  assert.equal(store.rows.get(EMAIL).codeHash, hashEmailCode(EMAIL, delivered, SECRET));
  assert.notEqual(store.rows.get(EMAIL).codeHash, delivered);
  assert.equal(await verifyEmailCode({ email: EMAIL, code: delivered, secret: SECRET, store }), true);
});

test("expired codes cannot be used", async () => {
  const store = memoryStore();
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "123456", send: async () => true,
  });
  store.setNow(EMAIL_OTP_TTL_MINUTES * MINUTE);
  assert.equal(await verifyEmailCode({ email: EMAIL, code: "123456", secret: SECRET, store }), false);
});

test("a valid code can only be consumed once", async () => {
  const store = memoryStore();
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "123456", send: async () => true,
  });
  const verify = () => verifyEmailCode({ email: EMAIL, code: "123456", secret: SECRET, store });
  const results = await Promise.all([verify(), verify()]);
  assert.equal(results.filter(Boolean).length, 1);
});

test("invalid codes count toward the per-code attempt limit", async () => {
  const store = memoryStore();
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "123456", send: async () => true,
  });
  for (let attempt = 0; attempt < EMAIL_OTP_ATTEMPT_LIMIT; attempt++) {
    const code = attempt === 0 ? "not-a-code" : "000000";
    assert.equal(await verifyEmailCode({ email: EMAIL, code, secret: SECRET, store }), false);
  }
  assert.equal(store.rows.get(EMAIL).codeHash, null);
});

test("code requests are limited to one per email during the active-code window", async () => {
  const store = memoryStore();
  let sends = 0;
  const request = () => requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => String(sends).padStart(6, "0"),
    send: async () => { sends++; return true; },
  });
  await request();
  await request();
  assert.equal(sends, EMAIL_OTP_REQUEST_LIMIT);
  assert.equal(store.rows.get(EMAIL).requestCount, 1);

  store.setNow(EMAIL_OTP_REQUEST_WINDOW_MINUTES * MINUTE);
  await request();
  assert.equal(sends, EMAIL_OTP_REQUEST_LIMIT + 1);
  assert.equal(store.rows.get(EMAIL).requestCount, 1);
});

test("attempts accumulate across code replacements and reset only after their window", async () => {
  const store = memoryStore();
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "111111", send: async () => true,
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    assert.equal(await verifyEmailCode({ email: EMAIL, code: "000000", secret: SECRET, store }), false);
  }
  store.setNow(EMAIL_OTP_REQUEST_WINDOW_MINUTES * MINUTE);
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "222222", send: async () => true,
  });
  assert.equal(store.rows.get(EMAIL).attempts, 3);
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal(await verifyEmailCode({ email: EMAIL, code: "000000", secret: SECRET, store }), false);
  }
  assert.equal(store.rows.get(EMAIL).codeHash, null);

  store.setNow((EMAIL_OTP_REQUEST_WINDOW_MINUTES + 1) * MINUTE);
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "444444", send: async () => true,
  });
  assert.equal(store.rows.get(EMAIL).codeHash, null);
  assert.equal(store.rows.get(EMAIL).attempts, EMAIL_OTP_ATTEMPT_LIMIT);

  store.setNow(EMAIL_OTP_ATTEMPT_WINDOW_HOURS * 60 * MINUTE);
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "333333", send: async () => true,
  });
  assert.equal(store.rows.get(EMAIL).attempts, 0);
  assert.equal(await verifyEmailCode({ email: EMAIL, code: "333333", secret: SECRET, store }), true);
});

test("delivery failure invalidates the newly issued code", async () => {
  const store = memoryStore();
  await requestEmailCode({
    email: EMAIL, secret: SECRET, store, generateCode: () => "123456", send: async () => false,
  });
  assert.equal(store.rows.get(EMAIL).codeHash, null);
});
