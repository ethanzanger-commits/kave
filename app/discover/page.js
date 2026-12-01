import Nav from "../Nav";
import { overlap } from "@/lib/avail";
import { missing, depth } from "@/lib/complete";
import { memberIds } from "@/lib/members";
import { auth } from "@/auth";
import { db, client } from "@/db";
import Flair from "../Flair";
import MemberCard, { Photo } from "../MemberCard";
import Prompts from "../Prompts";
import { cityOf } from "@/lib/place";
import { winnerMap, isNewProfile, short } from "@/lib/leaders";
import { profiles, users, swipes, blocks, matches } from "@/schema";
import { eq, ne, or, sql, isNotNull, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { swipe, toggleFree } from "../actions";
import { score, reasons, learn } from "@/lib/match";
import { trackOnce } from "@/lib/track";
export const metadata = { title: "Discover · Kave" };
export default async function Discover({ searchParams }) {
  const s = await auth(); if (!s?.user?.id) redirect("/"); const me = s.user.id;
  const view = (await searchParams)?.view === "dismissed" ? "dismissed" : "today";
  const [mine] = await db.select().from(profiles).where(eq(profiles.userId, me));
  const [meU] = await db.select().from(users).where(eq(users.id, me));
  if (missing(mine, meU?.image).length) redirect("/profile");
  await trackOnce(me, "discover_viewed", 12);
  const free = mine.freeUntil && mine.freeUntil > new Date();
  const mySw = await db.select().from(swipes).where(eq(swipes.from, me));
  const seen = new Set(mySw.map((x) => x.to));
  const dismissedIds = new Set(mySw.filter((x) => !x.yes).map((x) => x.to));
  const bl = await db.select().from(blocks).where(or(eq(blocks.from, me), eq(blocks.to, me)));
  const blocked = new Set(bl.map((b) => (b.from === me ? b.to : b.from)));
  blocked.forEach((id) => seen.add(id));
  const ok = await memberIds(client);
  const all = (await db.select({ p: profiles, u: users }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(ne(profiles.userId, me)).limit(2000)).filter((r) => ok.has(r.p.userId));
  const name = (r) => short(r.u.name, r.u.email);

  if (view === "dismissed") {
    const list = all.filter((r) => dismissedIds.has(r.p.userId) && !blocked.has(r.p.userId));
    return (
      <main className="wide">
        <Nav />
        <h1 className="title">Discover</h1>
        <div className="tabs"><a href="/discover">Today</a><a href="/discover?view=dismissed" aria-current="page">Passed on</a></div>
        <p className="lead">Changed your mind? Anyone here can still be asked for a coffee.</p>
        {list.length === 0 ? <div className="empty"><b>Nobody here.</b> When you tap "Show me someone else", that person lands here instead of disappearing.</div> : (
          <ul className="pgrid">{list.map((r) => <MemberCard key={r.p.userId} r={r} />)}</ul>)}
      </main>
    );
  }

  const near = all.filter((x) => cityOf(x.p) && cityOf(x.p) === cityOf(mine)).length;
  const inv = Object.fromEntries((await db.select({ u: profiles.invitedBy, c: sql`count(*)` }).from(profiles).where(isNotNull(profiles.invitedBy)).groupBy(profiles.invitedBy)).map((r) => [r.u, Number(r.c)]));
  const past = (await db.select().from(matches).where(or(eq(matches.a, me), eq(matches.b, me)))).filter((m) => m.met != null).map((m) => ({ id: m.a === me ? m.b : m.a, met: m.met }));
  const hp = past.length ? await db.select().from(profiles).where(inArray(profiles.userId, past.map((h) => h.id))) : [];
  const hist = past.map((h) => ({ met: h.met, p: hp.find((x) => x.userId === h.id) || {} }));
  const win = await winnerMap(client);
  const rank = (x) => score(mine, x.p) + learn(x.p, hist) + ((inv[x.p.userId] || 0) >= 5 ? 2 : 0) + (x.p.freeUntil && x.p.freeUntil > new Date() ? (free ? 4 : 2) : 0) + (overlap(mine, x.p).length ? 2 : 0) + ((win[x.p.userId] || []).length ? 6 : 0) + (isNewProfile(x.p) ? 2 : 0);
  const queue = all.filter((x) => !seen.has(x.p.userId)).sort((a, b) => rank(b) - rank(a));
  const [pick, ...rest] = queue; const more = rest.slice(0, 3);
  const dismissedCount = [...dismissedIds].filter((id) => !blocked.has(id) && all.some((r) => r.p.userId === id)).length;
  const common = pick ? overlap(mine, pick.p) : [];
  const why = pick ? reasons(mine, pick.p) : [];
  const lead = pick ? (why[0]?.t || (pick.p.canHelp ? `${name(pick).split(" ")[0]} can help with ${pick.p.canHelp}.` : common.length ? `You're both free ${common[0]}.` : "Someone outside your usual circle, which is where good conversations start.")) : "";
  const pickFree = pick && pick.p.freeUntil && pick.p.freeUntil > new Date();
  return (
    <main className="wide">
      <Nav />
      <h1 className="title">Discover</h1>
      <div className="tabs"><a href="/discover" aria-current="page">Today</a><a href="/discover?view=dismissed">Passed on{dismissedCount > 0 ? ` (${dismissedCount})` : ""}</a></div>
      <div className="free-row">
        <p className="meta">{ok.size} members across Israel, {near} in {cityOf(mine) || "your city"}. <a href="/around">Browse everyone</a></p>
        <form action={toggleFree}><button className={free ? "primary" : ""}>{free ? "You're free this week (tap to undo)" : "I'm free for coffee this week"}</button></form>
      </div>
      {depth(mine).length >= 3 && <p className="nudge">Introductions get better with a little more about you. <a href="/profile#more">Add a few lines</a></p>}
      {!pick ? (
        <div className="empty" style={{ marginTop: "1.2rem" }}><b>You're all caught up.</b> New people join every week. In the meantime you can <a href="/discover?view=dismissed">revisit people you passed on</a>, <a href="/around">browse everyone</a>, or <a href="/invite">invite someone you'd like to see here</a>.</div>
      ) : (
        <article className="profile split feature">
          <a className="photo" href={"/member/" + pick.p.userId} aria-label={`Open ${name(pick)}'s profile`}><Photo u={pick.u} name={name(pick)} /></a>
          <div className="body">
            <p className="pick">Your Kave pick today</p>
            <h2 className="title" style={{ marginTop: 0 }}><a href={"/member/" + pick.p.userId}>{name(pick)}</a></h2>
            <p className="role">{[pick.p.headline, pick.p.company].filter(Boolean).join(" at ")}</p>
            <ul className="facts">{[cityOf(pick.p), pick.p.industry].filter(Boolean).map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="chips"><Flair cats={win[pick.p.userId]} isNew={isNewProfile(pick.p)} />{pickFree && <span className="chip live">Free this week</span>}</p>
            <p className="reason-lead">{lead}</p>
            <section className="reasons" aria-label="Why you two should meet">
              <h3>Why you two should meet</h3>
              {why.length === 0 && common.length === 0
                ? <p>You don't overlap on anything yet, which is the point: this is someone outside your usual circle.</p>
                : <dl>{why.map((r) => <div key={r.k}><dt>{r.k}</dt><dd>{r.t}</dd></div>)}{common.length > 0 && <div><dt>Both free</dt><dd>{common.join(", ")}.</dd></div>}</dl>}
            </section>
            <Prompts p={pick.p} />
            {(pick.p.skills || []).length > 0 && <p className="chips">{pick.p.skills.slice(0, 6).map((x) => <span className="chip" key={x}>{x}</span>)}</p>}
            <div className="sticky bleed inline-desktop feature-actions">
              <div className="actions">
                <form action={swipe.bind(null, pick.p.userId, true)}><button className="accent">Ask for a coffee</button></form>
                <form action={swipe.bind(null, pick.p.userId, false)}><button>Show me someone else</button></form>
              </div>
            </div>
            <p className="hint">If they say yes, you'll choose a public café and a time together. They are never told if you pass.</p>
            <p className="meta"><a href={"/member/" + pick.p.userId}>See full profile</a></p>
          </div>
        </article>)}
      {more.length > 0 && <>
        <div className="section-h"><h2>More people worth meeting</h2><small><a href="/around">See everyone</a></small></div>
        <ul className="pgrid featured">{more.map((r) => <MemberCard key={r.p.userId} r={r} win={win} reason={reasons(mine, r.p)[0]?.t} />)}</ul></>}
    </main>
  );
}
