import { createHmac, randomInt } from "node:crypto";

export const EMAIL_OTP_TTL_MINUTES = 10;
export const EMAIL_OTP_REQUEST_LIMIT = 1;
export const EMAIL_OTP_REQUEST_WINDOW_MINUTES = 10;
export const EMAIL_OTP_ATTEMPT_LIMIT = 5;
export const EMAIL_OTP_ATTEMPT_WINDOW_HOURS = 24;

const CODE_PATTERN = /^\d{6}$/;

export function generateEmailCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashEmailCode(email, code, secret) {
  if (!secret) throw new Error("AUTH_SECRET is required to hash email verification codes");
  return createHmac("sha256", secret).update(`${email}\0${code}`).digest("hex");
}

export function createEmailOtpStore(client) {
  return {
    async issue(email, codeHash) {
      const [row] = await client`
        insert into "emailOtp" (
          email, "codeHash", "expiresAt", "windowStartedAt", "requestCount",
          "attemptWindowStartedAt", attempts, "consumedAt"
        )
        values (${email}, ${codeHash}, now() + interval '10 minutes', now(), 1, now(), 0, null)
        on conflict (email) do update set
          "codeHash" = excluded."codeHash",
          "expiresAt" = excluded."expiresAt",
          "windowStartedAt" = now(),
          "requestCount" = 1,
          "attemptWindowStartedAt" = case
            when "emailOtp"."attemptWindowStartedAt" <= now() - interval '24 hours' then now()
            else "emailOtp"."attemptWindowStartedAt"
          end,
          attempts = case
            when "emailOtp"."attemptWindowStartedAt" <= now() - interval '24 hours' then 0
            else "emailOtp".attempts
          end,
          "consumedAt" = null
        where "emailOtp"."windowStartedAt" <= now() - interval '10 minutes'
          and (
            "emailOtp"."attemptWindowStartedAt" <= now() - interval '24 hours'
            or "emailOtp".attempts < ${EMAIL_OTP_ATTEMPT_LIMIT}
          )
        returning email`;
      return Boolean(row);
    },
    async invalidate(email, codeHash) {
      await client`update "emailOtp" set "codeHash" = null where email = ${email} and "codeHash" = ${codeHash}`;
    },
    async consume(email, codeHash) {
      const matches = Boolean(codeHash);
      const [row] = await client`
        update "emailOtp"
        set attempts = attempts + case
              when ${matches} and "codeHash" = ${codeHash} then 0
              else 1
            end,
            "codeHash" = case
              when ${matches} and "codeHash" = ${codeHash} then null
              when attempts + 1 >= ${EMAIL_OTP_ATTEMPT_LIMIT} then null
              else "codeHash"
            end,
            "consumedAt" = case
              when ${matches} and "codeHash" = ${codeHash} then now()
              else "consumedAt"
            end
        where email = ${email} and "codeHash" is not null
          and "expiresAt" > now() and attempts < ${EMAIL_OTP_ATTEMPT_LIMIT}
        returning "consumedAt"`;
      return Boolean(row?.consumedAt);
    },
  };
}

export async function requestEmailCode({
  email,
  secret,
  store,
  send,
  generateCode = generateEmailCode,
}) {
  const code = generateCode();
  const codeHash = hashEmailCode(email, code, secret);
  const issued = await store.issue(email, codeHash);
  if (!issued) return { accepted: false, sent: false };
  try {
    const sent = Boolean(await send(code));
    if (!sent) await store.invalidate(email, codeHash);
    return { accepted: true, sent };
  } catch (error) {
    await store.invalidate(email, codeHash);
    throw error;
  }
}

export function verifyEmailCode({ email, code, secret, store }) {
  const codeHash = CODE_PATTERN.test(code)
    ? hashEmailCode(email, code, secret)
    : null;
  return store.consume(email, codeHash);
}
