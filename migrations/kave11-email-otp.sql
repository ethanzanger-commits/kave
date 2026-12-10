-- Stores only an HMAC hash of the current email verification code.
-- Request windows and failed attempts are retained for atomic rate limiting.
create table if not exists "emailOtp" (
  email text primary key,
  "codeHash" text,
  "expiresAt" timestamp not null,
  "windowStartedAt" timestamp not null,
  "requestCount" integer not null default 1,
  "attemptWindowStartedAt" timestamp not null,
  attempts integer not null default 0,
  "consumedAt" timestamp
);
