// The one definition of "a Kave member". Every member total, list and count in the app comes from here.
// A member has: a real (non-demo, non-test) account, a photo, a city, a headline and the 18+ confirmation.
// Duplicates (the same email in a different case) count once: the earliest account wins.
// Deleted accounts have no user row, so they can never be counted.
// migrations/kave9-growth2.sql defines the complete_member view with the same rules for the growth reports.
export const TEST_EMAIL = "(^test|^demo|\\+test|@example\\.|@test\\.|\\.test$)";
export async function memberIds(q) {
  const rows = await q`select u.id from "user" u join profile p on p."userId" = u.id
    where p."ageOk" and not coalesce(p."isDemo", false) and u.id not like 'demo-%' and u.image is not null
      and coalesce(p.headline, '') <> '' and coalesce(p.city, '') <> ''
      and (u.email is null or u.email !~* ${TEST_EMAIL})
      and not exists (select 1 from "user" d where u.email is not null and lower(d.email) = lower(u.email) and d.id <> u.id and (d."createdAt" < u."createdAt" or (d."createdAt" = u."createdAt" and d.id < u.id)))`;
  return new Set(rows.map((r) => r.id));
}
export async function memberCount(q) { return (await memberIds(q)).size; }
// Members with a full profile (about and a skill too). A progress signal for admins, not an access rule.
export async function richCount(q) {
  const rows = await q`select count(*)::int as n from profile p where coalesce(p.about, '') <> '' and jsonb_array_length(coalesce(p.skills, '[]'::jsonb)) > 0 and p."userId" in (select id from "user")`;
  return rows[0].n;
}
// Registered accounts: real people who signed in, excluding demo and test accounts and duplicate emails. Includes unfinished profiles.
export async function accountCount(q) {
  const rows = await q`select count(*)::int as n from "user" u where u.id not like 'demo-%' and (u.email is null or u.email !~* ${TEST_EMAIL})
    and not exists (select 1 from "user" d where u.email is not null and lower(d.email) = lower(u.email) and d.id <> u.id and (d."createdAt" < u."createdAt" or (d."createdAt" = u."createdAt" and d.id < u.id)))`;
  return rows[0].n;
}
