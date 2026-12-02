-- Kave growth loop, stories and one member definition. Additive and safe to run more than once.
-- 1. Where a referred member came from (linkedin, whatsapp, copy, card...), captured from the referral link.
alter table "user" add column if not exists "referralChannel" text;
-- 2. Shares: "initiated" when a member opens a share action, "published" when they confirm they posted (LinkedIn) or paste the post URL.
create table if not exists share (
  id text primary key default gen_random_uuid()::text,
  "userId" text not null, channel text not null, moment text not null,
  status text not null default 'initiated', "postUrl" text,
  at timestamp default now(), "publishedAt" timestamp
);
create index if not exists share_user_idx on share ("userId");
create index if not exists share_channel_idx on share (channel, status);
-- 3. Visits to a member's referral link, by channel.
create table if not exists referral_visit (
  id text primary key default gen_random_uuid()::text,
  referrer text not null, channel text, moment text, at timestamp default now()
);
create index if not exists referral_visit_ref_idx on referral_visit (referrer);
-- 4. Coffee stories. Nothing is shown anywhere until an admin approves it; personal details need their own consent.
create table if not exists story (
  id text primary key default gen_random_uuid()::text,
  "userId" text not null, "matchId" text, body text not null,
  "consentStory" boolean not null default false, "consentDetails" boolean not null default false,
  status text not null default 'pending', spotlight boolean not null default false,
  "postUrl" text, "reviewedAt" timestamp, "publishedAt" timestamp, at timestamp default now()
);
create unique index if not exists story_match_user on story ("matchId", "userId") where "matchId" is not null;
create index if not exists story_status_idx on story (status);
-- 5. One definition of a member (mirrors lib/members.js): real account, photo, city, headline, 18+, no test emails, one account per email.
create or replace view complete_member as
select u.id, u.name, u.email, u.source, u."referredBy", u."createdAt", p."completedAt", p."invitedBy", p.city, p.headline
from "user" u join profile p on p."userId" = u.id
where p."ageOk" and not coalesce(p."isDemo", false) and u.id not like 'demo-%' and u.image is not null
  and coalesce(p.headline, '') <> '' and coalesce(p.city, '') <> ''
  and (u.email is null or u.email !~* '(^test|^demo|\+test|@example\.|@test\.|\.test$)')
  and not exists (select 1 from "user" d where u.email is not null and lower(d.email) = lower(u.email) and d.id <> u.id and (d."createdAt" < u."createdAt" or (d."createdAt" = u."createdAt" and d.id < u.id)));

-- 6. Registered accounts (mirrors accountCount in lib/members.js): real people who signed in, incl. unfinished profiles. Used by admin reports.
create or replace view real_account as
select u.* from "user" u
where u.id not like 'demo-%'
  and (u.email is null or u.email !~* '(^test|^demo|\+test|@example\.|@test\.|\.test$)')
  and not exists (select 1 from "user" d where u.email is not null and lower(d.email) = lower(u.email) and d.id <> u.id and (d."createdAt" < u."createdAt" or (d."createdAt" = u."createdAt" and d.id < u.id)));
