import { auth } from "@/auth";
import { db, client } from "@/db";
import { profiles, users, swipes, blocks } from "@/schema";
import { eq, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { missing } from "@/lib/complete";
import { memberIds } from "@/lib/members";
import { reasons } from "@/lib/match";
import Nav from "../Nav";
import MemberCard from "../MemberCard";
import { cityOf } from "@/lib/place";
import { winnerMap, isNewProfile, short } from "@/lib/leaders";
import { score } from "@/lib/match";
import { overlap } from "@/lib/avail";
export const metadata = { title: "People · Kave" };
export default async function Around({ searchParams }) {
  const s = await auth(); if (!s?.user?.id) redirect("/"); const me = s.user.id;
  const q = (await searchParams) || {};
  const city = q.city || "", industry = q.industry || "", skill = String(q.skill || "").trim().toLowerCase(), helpq = String(q.help || "").trim().toLowerCase(), nameq = String(q.name || "").trim().toLowerCase();
  const freeOnly = q.free === "1";
  const filtered = Boolean(city || industry || skill || helpq || nameq || freeOnly);
  const [mine = {}] = await db.select().from(profiles).where(eq(profiles.userId, me));
  const [meU] = await db.select().from(users).where(eq(users.id, me));
  if (missing(mine, meU?.image).length) redirect("/profile");
  const seen = new Set((await db.select({ t: swipes.to }).from(swipes).where(eq(swipes.from, me))).map((x) => x.t));
  const blocked = new Set();
  (await db.select().from(blocks).where(or(eq(blocks.from, me), eq(blocks.to, me)))).forEach((b) => { const id = b.from === me ? b.to : b.from; blocked.add(id); seen.add(id); });
  const ok = await memberIds(client);
  const rows = (await db.select({ p: profiles, u: { id: users.id, name: users.name, email: users.email } }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(ne(profiles.userId, me)).limit(2000)).filter((r) => ok.has(r.p.userId));
  const win = await winnerMap(client);
  const cities = {}; rows.forEach((r) => { const values = new Set([cityOf(r.p), r.p.workCity, ...(r.p.travelAreas || [])].filter(Boolean)); values.forEach((cityName) => { cities[cityName] = (cities[cityName] || 0) + 1; }); });
  const industries = [...new Set(rows.map((r) => r.p.industry).filter(Boolean))].sort();
  const match = (r) => (!city || cityOf(r.p) === city || r.p.workCity === city || (r.p.travelAreas || []).includes(city)) && (!industry || r.p.industry === industry) && (!nameq || String(r.u.name || "").toLowerCase().includes(nameq))
    && (!skill || (r.p.skills || []).some((x) => String(x).toLowerCase().includes(skill)))
    && (!helpq || String(r.p.canHelp || "").toLowerCase().includes(helpq))
    && (!freeOnly || (r.p.freeUntil && r.p.freeUntil > new Date()));
  const pool = rows.filter((r) => (nameq ? !blocked.has(r.p.userId) : !seen.has(r.p.userId)) && match(r));
  const rank = (r) => score(mine, r.p) + (overlap(mine, r.p).length ? 2 : 0) + ((win[r.p.userId] || []).length ? 3 : 0) + (r.p.freeUntil && r.p.freeUntil > new Date() ? 1 : 0);
  const worth = [...pool].sort((a, b) => rank(b) - rank(a)).slice(0, 3);
  const used = new Set(worth.map((r) => r.p.userId)), fresh = (l) => l.filter((r) => !used.has(r.p.userId));
  const newest = fresh(pool.filter((r) => isNewProfile(r.p))).slice(0, 5); newest.forEach((r) => used.add(r.p.userId));
  const sameInd = mine.industry ? fresh(pool.filter((r) => r.p.industry === mine.industry)).slice(0, 4) : []; sameInd.forEach((r) => used.add(r.p.userId));
  const diff = fresh(pool.filter((r) => r.p.industry && r.p.industry !== mine.industry)).sort((a, b) => score(mine, b.p) - score(mine, a.p)).slice(0, 4);
  const reasonFor = (r) => reasons(mine, r.p)[0]?.t || (r.p.canHelp ? `Can help with: ${r.p.canHelp}` : "");
  const Section = ({ title, note, list, big }) => list.length === 0 ? null : <section><div className="section-h"><h2>{title}</h2>{note && <small>{note}</small>}</div><ul className={"pgrid" + (big ? " featured" : " wide4")}>{list.map((r) => <MemberCard key={r.p.userId} r={r} win={win} reason={reasonFor(r)} />)}</ul></section>;
  const without = (k) => { const e = { city, industry, skill: q.skill || "", help: q.help || "", name: q.name || "", free: freeOnly ? "1" : "" }; delete e[k]; const qs = new URLSearchParams(Object.entries(e).filter(([, v]) => v)).toString(); return "/around" + (qs ? "?" + qs : ""); };
  const active = [[city, "city"], [industry, "industry"], [q.skill, "skill"], [q.help, "help"], [q.name && `Name: ${q.name}`, "name"], [freeOnly && "Free this week", "free"]].filter(([v]) => v);
  return (
    <main className="wide">
      <Nav />
      <h1 className="title">People</h1>
      <p className="lead">{ok.size} {ok.size === 1 ? "member" : "members"} across Israel. Ask anyone for a coffee, or open their profile first.</p>
      <form className="filterbar" method="get" action="/around">
        <label>City<select name="city" defaultValue={city}><option value="">All cities</option>{Object.entries(cities).map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}</select></label>
        <label>Industry<select name="industry" defaultValue={industry}><option value="">Any industry</option>{industries.map((i) => <option key={i} value={i}>{i}</option>)}</select></label>
        <label>Search by name<input name="name" type="search" defaultValue={q.name || ""} placeholder="Enter a member's name" autoComplete="off" /></label>
        <div className="go"><button className="primary">Show people</button></div>
        <details open={Boolean(skill || helpq || freeOnly)}><summary>More filters</summary>
          <div className="more-fields">
            <label>Skill<input name="skill" defaultValue={q.skill || ""} placeholder="e.g. growth" /></label>
            <label>Can help with<input name="help" defaultValue={q.help || ""} placeholder="e.g. hiring" /></label>
            <label className="check"><input type="checkbox" name="free" value="1" defaultChecked={freeOnly} />Only people free this week</label>
          </div></details>
      </form>
      {filtered && <div className="active-filters"><small>Showing:</small>{active.map(([v, k]) => <a key={k} className="chip" href={without(k)} aria-label={`Remove filter ${v}`}>{v} ×</a>)}<a href="/around">Clear all</a></div>}
      {pool.length === 0 ? (
        <div className="empty"><b>{filtered ? "Nobody matches those filters." : "Nobody new to show right now."}</b> {filtered ? "Try fewer filters. " : ""}You can <a href="/discover?view=dismissed">revisit people you passed on</a> or <a href="/invite">invite someone you'd like to see here</a>.</div>
      ) : filtered ? (
        <Section title={`${pool.length} ${pool.length === 1 ? "person" : "people"}`} note="Sorted by how well they fit you." list={[...pool].sort((a, b) => rank(b) - rank(a)).slice(0, 40)} />
      ) : (
        <>
          <Section big title="People worth meeting" note="Picked for you from your skills, city and availability." list={worth} />
          <Section title="New to Kave" note="Joined in the last week." list={newest} />
          <Section title="In your industry" note={mine.industry ? `Also working in ${mine.industry}.` : ""} list={sameInd} />
          <Section title="Different perspectives" note="Another field, with something in common." list={diff} />
        </>
      )}
    </main>
  );
}
