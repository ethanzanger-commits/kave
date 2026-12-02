-- Kave growth migration
-- Safe to run more than once. Preserves existing production tables and story columns.

-- 1. Referral source on user accounts.
alter table "user"
add column if not exists "referralChannel" text;

-- 2. Share tracking. Existing production table already has these fields.
create table if not exists share (
  id text primary key default gen_random_uuid()::text,
  "userId" text not null,
  channel text not null,
  moment text not null,
  status text not null default 'initiated',
  "postUrl" text,
  at timestamp default now(),
  "publishedAt" timestamp
);

create index if not exists share_user_idx on share ("userId");
create index if not exists share_at_idx on share (at);
create index if not exists share_channel_idx on share (channel, status);

-- 3. Referral visits use referrer, channel and moment (not code).
create table if not exists referral_visit (
  id text primary key default gen_random_uuid()::text,
  referrer text not null,
  channel text,
  moment text,
  at timestamp default now()
);

create index if not exists referral_visit_channel_idx
on referral_visit (channel);
create index if not exists referral_visit_ref_idx on referral_visit (referrer);

-- 4. Stories. Upgrade the older production table without dropping legacy columns.
create table if not exists story (
  id text primary key default gen_random_uuid()::text,
  "userId" text,
  name text not null default 'A Kave member',
  body text not null,
  consent boolean not null default false,
  status text not null default 'pending',
  source text not null default 'member',
  at timestamp default now(),
  "matchId" text,
  "consentStory" boolean not null default false,
  "consentDetails" boolean not null default false,
  spotlight boolean not null default false,
  "postUrl" text,
  "reviewedAt" timestamp,
  "publishedAt" timestamp
);

alter table story add column if not exists "matchId" text;
alter table story add column if not exists "consentStory" boolean not null default false;
alter table story add column if not exists "consentDetails" boolean not null default false;
alter table story add column if not exists spotlight boolean not null default false;
alter table story add column if not exists "postUrl" text;
alter table story add column if not exists "reviewedAt" timestamp;
alter table story add column if not exists "publishedAt" timestamp;

-- New submissions omit the legacy name field.
alter table story alter column name set default 'A Kave member';

create unique index if not exists story_match_user
on story ("matchId", "userId")
where "matchId" is not null;

create index if not exists story_status_idx on story (status);

-- 5. Completed members: match lib/members.js exactly.
-- Earliest account wins when email addresses are duplicated.
create or replace view complete_member as
select
  u.id,
  u.name,
  u.email,
  u.source,
  u."referredBy",
  u."createdAt",
  p."completedAt",
  p."invitedBy",
  p.city,
  p.headline
from "user" u
join profile p on p."userId" = u.id
where p."ageOk"
  and not coalesce(p."isDemo", false)
  and u.id not like 'demo-%'
  and u.image is not null
  and coalesce(p.headline, '') <> ''
  and coalesce(p.city, '') <> ''
  and (u.email is null or u.email !~* '(^test|^demo|\+test|@example\.|@test\.|\.test$)')
  and not exists (
    select 1
    from "user" d
    where u.email is not null
      and lower(d.email) = lower(u.email)
      and d.id <> u.id
      and (
        d."createdAt" < u."createdAt"
        or (d."createdAt" = u."createdAt" and d.id < u.id)
      )
  );

-- 6. Registered accounts: same exclusions as accountCount() in lib/members.js.
create or replace view real_account as
select
  u.id,
  u.name,
  u.email,
  u.image,
  u.source,
  u."referredBy",
  u."createdAt"
from "user" u
where u.id not like 'demo-%'
  and (u.email is null or u.email !~* '(^test|^demo|\+test|@example\.|@test\.|\.test$)')
  and not exists (
    select 1
    from "user" d
    where u.email is not null
      and lower(d.email) = lower(u.email)
      and d.id <> u.id
      and (
        d."createdAt" < u."createdAt"
        or (d."createdAt" = u."createdAt" and d.id < u.id)
      )
  );
