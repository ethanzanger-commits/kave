// Run: npm i --no-save @electric-sql/pglite && node tests/members.test.mjs
// One member definition: Profile, Discover, People, the home page and the admin reports must all agree.
import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import { memberIds, memberCount, accountCount } from "../lib/members.js";
import { communityStats } from "../lib/community.js";
import { sharingReport } from "../lib/growthLoop.js";
import { impactFor } from "../lib/impact.js";
import { missing, depth } from "../lib/complete.js";
const pg = new PGlite(); const q = async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + "$" + i + x), v)).rows;
const sql = (f) => fs.readFileSync(new URL("../migrations/" + f, import.meta.url), "utf8");
await pg.exec(`create table "user" (id text primary key, name text, email text, image text, "createdAt" timestamp default now());
create table profile ("userId" text primary key, headline text, company text, industry text, neighborhood text, city text, "refCode" text, "invitedBy" text, "isDemo" boolean default false, "ageOk" boolean default false, about text, skills jsonb, "completedAt" timestamp, "updatedAt" timestamp default now());
create table swipe ("fromId" text, "toId" text, yes boolean, at timestamp default now());
create table match (id text primary key default gen_random_uuid()::text, a text, b text, "whenText" text, place text, met boolean, status text, at timestamp default now());
create table message (id text primary key default gen_random_uuid()::text, "matchId" text, "fromId" text, text text, at timestamp default now());
create table event ("userId" text, name text not null, at timestamp default now());
create table thanks ("matchId" text, "fromId" text, text text, at timestamp default now());`);
await pg.exec(`create table share (
  id text primary key default gen_random_uuid()::text,
  "userId" text,
  channel text,
  moment text not null,
  status text default 'initiated',
  "postUrl" text,
  at timestamp default now(),
  "publishedAt" timestamp
);
create table referral_visit (
  id text primary key default gen_random_uuid()::text,
  referrer text not null,
  channel text,
  moment text,
  at timestamp default now()
);
create table story (
  id text primary key default gen_random_uuid()::text,
  "userId" text,
  name text not null,
  body text not null,
  consent boolean not null default false,
  status text not null default 'pending',
  source text not null default 'member',
  at timestamp default now()
);`);
await pg.exec(sql("kave2.sql").split("-- Give")[0]); await pg.exec(sql("kave7-community.sql")); await pg.exec(sql("kave8-growth.sql"));
await pg.exec(sql("kave9-growth2.sql")); await pg.exec(sql("kave9-growth2.sql")); // idempotent
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
let t = 0;
const U = async (id, o = {}) => {
  await pg.query(`insert into "user" (id,name,email,image,"createdAt") values ($1,$2,$3,$4, now() - ($5 || ' minutes')::interval)`, [id, o.name || id, o.email === undefined ? id + "@gmail.com" : o.email, o.img === false ? null : "d", String(1000 - t++)]);
  if (o.profile !== false) await pg.query(`insert into profile ("userId", headline, city, "ageOk", about, skills, "isDemo", "refCode", "invitedBy") values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [id, o.headline === undefined ? "h" : o.headline, o.city === undefined ? "Haifa" : o.city, o.age !== false, o.about === undefined ? null : o.about, o.skills || null, !!o.demo, o.code || null, o.by || null]);
};
await U("a1"); await U("a2", { about: "x", skills: '["s"]' }); await U("a3", { code: "code3" });             // members (a1 has no about or skills: still a member)
await U("nophoto", { img: false }); await U("nocity", { city: null }); await U("nohead", { headline: "" });   // not members
await U("under18", { age: false }); await U("demo-1", { demo: true }); await U("demo-2");                      // demo
await U("t1", { email: "test+kave@gmail.com" }); await U("t2", { email: "someone@example.com" });             // test accounts
await U("dupA", { email: "Same@Gmail.com" }); await U("dupB", { email: "same@gmail.com" });                    // duplicate email: earliest wins
await U("noprofile", { profile: false });
const ids = [...await memberIds(q)].sort();
ok(ids.join() === "a1,a2,a3,dupA", `members = ${ids.join()}`);
ok(await memberCount(q) === 4, "memberCount equals memberIds size");
const cm = (await q`select id from complete_member order by id`).map((r) => r.id).join();
ok(cm === "a1,a2,a3,dupA", `complete_member view agrees with lib/members.js (${cm})`);
ok((await communityStats(q, "5,10")).count === 4 && !("foundingLeft" in await communityStats(q)), "community counter uses the same count and has no Founding field");
const acc = await accountCount(q);
ok(acc === 9, `registered accounts exclude demo, test and duplicate emails (${acc})`);
ok(missing({ city: "x", headline: "h", ageOk: true }, "img").length === 0 && missing({ ageOk: true }, "img").join() === "city,headline", "onboarding needs only photo, city, headline and 18+");
ok(depth({ about: "a" }).length === 4 && depth({ about: "a", skills: ["s"], canHelp: "c", lookingFor: "l", availability: ["flexible"] }).length === 0, "profile depth lists optional prompts");
// referrals, shares, stories, impact
await U("f1", { by: "a3" }); await U("f2", { by: "a3" }); await U("f3", { by: "a3", img: false });
await pg.query(`update "user" set "referredBy" = 'a3', "referralChannel" = 'linkedin' where id in ('f1','f2','f3')`);
await pg.query(`insert into match (a,b,"whenText",status,met) values ('a3','f1','2026-11-20T09:00','confirmed',true),('a3','f2','2026-11-21T09:00','confirmed',null)`);
await pg.query(`insert into share ("userId", channel, moment, status, "postUrl") values ('a3','linkedin','profile','published','https://www.linkedin.com/posts/x'),('a3','linkedin','booked','initiated',null),('a3','whatsapp','profile','initiated',null)`);
await pg.query(`insert into share ("userId", channel, moment) values ('a3','copy','invite')`);
ok((await q`select status from share where channel = 'copy'`)[0].status === "initiated", "new shares default to initiated");
await pg.query(`insert into referral_visit (referrer, channel, moment) values ('a3','linkedin','profile'),('a3','linkedin','booked'),('a3','whatsapp','profile'),('a3',null,null)`);
await pg.query(`insert into story ("userId","matchId",body,"consentStory","consentDetails",status,spotlight) values ('a3','m1','good one',true,true,'approved',true)`);
await U("test-referral", { email: "test@example.com" });
await pg.query(`update "user" set "referredBy" = 'a3', "referralChannel" = 'linkedin' where id = 'test-referral'`);
const r = await sharingReport(q), li = r.rows.find((x) => x.channel === "linkedin");
ok(li.attempts === 2 && li.linkedin_posts_reported === 1 && li.linkedin_posts_with_link === 1, "LinkedIn share attempts are separate from self-reported posts: " + JSON.stringify(li));
ok(li.visits === 2 && li.registrations === 3 && li.completed_profiles === 2, "visits, registrations and completed profiles by channel (the no-photo friend is registered, not a member)");
ok(li.first_coffee === 2 && li.completed_coffee === 1, "first and completed coffees by referral channel");
ok(r.rows.find((x) => x.channel === "unknown")?.visits === 1, "visits with no channel show as unknown");
ok(r.stories.total === 1 && r.stories.spotlights === 1 && r.stories.approved === 1, "story and spotlight counts");
await pg.query(`delete from profile where "userId" = 'test-referral'`); await pg.query(`delete from "user" where id = 'test-referral'`);
const im = await impactFor(q, "a3");
ok(im.coffees === 1 && im.friends === 2 && im.joined === 3, `impact counts completed coffees (1) and friends who became members (2 of 3 joined): ${im.coffees}/${im.friends}/${im.joined}`);
ok(im.earned.length === 1 && im.earned[0].slug === "connector" && im.next.slug === "community-builder", "Connector needs friends and a coffee; next goal is Community Builder");
const un = await impactFor(q, "a1");
ok(un.earned.length === 0 && un.coffees === 0, "no friends and no coffees earns nothing");
await pg.query(`delete from "user" where id = 'a2'`);
ok(!(await memberIds(q)).has("a2"), "a deleted account drops out of every count");
ok((await q`select count(*)::int as n from real_account`)[0].n === await accountCount(q), "real_account view agrees with accountCount, so admin reports match the app");
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
