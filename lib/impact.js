import { memberIds } from "./members.js";
import { earned, nextAchievement, coffeeMilestone } from "./rewards.js";
// A member's Kave impact, from real rows. `friends` are referred people who are now members (finished the basics).
export async function impactFor(q, me) {
  const [c] = await q`select count(*)::int as n from match where (a = ${me} or b = ${me}) and met`;
  const refs = await q`select u.id from "user" u left join profile p on p."userId" = u.id where u.id <> ${me} and (u."referredBy" = ${me} or p."invitedBy" = ${me})`;
  const ok = await memberIds(q);
  const friends = refs.filter((r) => ok.has(r.id)).length;
  let stories = 0, shares = 0, posted = 0;
  try {
    [{ n: stories }] = await q`select count(*)::int as n from story where "userId" = ${me} and status in ('approved', 'published')`;
    [{ n: shares, p: posted }] = await q`select count(*)::int as n, (count(*) filter (where status = 'published'))::int as p from share where "userId" = ${me}`;
  } catch {}
  const i = { coffees: c.n, friends, joined: refs.length, stories, shares, posted };
  return { ...i, earned: earned(i), next: nextAchievement(i), milestone: coffeeMilestone(i.coffees) };
}
