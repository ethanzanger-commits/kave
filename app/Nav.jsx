import { auth } from "@/auth";
import { client } from "@/db";
import NavLinks from "./NavLinks";
// Primary nav is four items. Secondary pages live under the menu. Badges show real counts only.
async function counts(me) {
  try {
    const [r] = await client`select
      (select count(*) from swipe s where s."toId" = ${me} and s.yes and not exists (select 1 from swipe y where y."fromId" = ${me} and y."toId" = s."fromId") and not exists (select 1 from block b where (b."fromId" = ${me} and b."toId" = s."fromId") or (b."fromId" = s."fromId" and b."toId" = ${me})))::int
      + (select count(*) from match m where (m.a = ${me} or m.b = ${me}) and m.status = 'proposed' and m."proposedBy" <> ${me})::int
      + (select count(*) from intro i where (i.a = ${me} and i."aYes" is null) or (i.b = ${me} and i."bYes" is null))::int as pending,
      (select count(*) from match m where (m.a = ${me} or m.b = ${me}) and case when m."whenText" ~ '^\\d{4}-\\d{2}-\\d{2}T' then m."whenText"::timestamp > (now() at time zone 'Asia/Jerusalem') else false end and (m.status = 'confirmed' or (m.status is null)))::int as upcoming,
      (select count(*) from message msg join match m on m.id = msg."matchId" where (m.a = ${me} or m.b = ${me}) and msg."fromId" <> ${me} and msg."readAt" is null)::int as unread`;
    let updates = 0;
    try { updates = Number((await client`select count(*)::int as c from community_message_recipient where user_id=${me} and read_at is null`)[0]?.c || 0); } catch {}
    return { pending: Number(r.pending || 0), upcoming: Number(r.upcoming || 0), unread: Number(r.unread || 0), updates };
  } catch { return { pending: 0, upcoming: 0, unread: 0, updates: 0 }; }
}
export default async function Nav({ minimal = false }) {
  // minimal: shown while a profile is unfinished, so the only way forward is the form (no links that bounce back).
  if (minimal) return <nav className="minimal" aria-label="Main"><span className="brand">kave</span></nav>;
  const s = await auth().catch(() => null);
  const c = s?.user?.id ? await counts(s.user.id) : { pending: 0, upcoming: 0, unread: 0, updates: 0 };
  return (
    <nav aria-label="Main">
      <a className="brand" href="/discover">kave</a>
      <NavLinks pending={c.pending > 0 ? c.pending : 0} upcoming={c.upcoming} unread={c.unread} />
      <details className="more"><summary>More</summary><div><a href="/updates">Community updates{c.updates > 0 ? " (" + c.updates + ")" : ""}</a><a href="/saved">Saved members</a><a href="/circles">Circles</a><a href="/leaderboard">Leaders</a><a href="/invite">Invite and impact</a><a href="/how-to">How it works</a><a href="/contact">Contact</a></div></details>
    </nav>
  );
}
