import Nav from "../Nav";
import { short } from "@/lib/leaders";
import { auth } from "@/auth";
import { db, client } from "@/db";
import { profiles, users, matches, thanks, messages, intros, swipes, blocks } from "@/schema";
import { eq, or, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { schedule, blockUser, checkIn, sendThanks, respond, sendMessage, makeIntro, answerIntro, swipe, hideThanks } from "../actions";
import BookForm from "../BookForm";
import MsgForm from "../MsgForm";
import MessageDetails from "../MessageDetails";
import { IL } from "../Icons";
import { starters } from "@/lib/match";
import { cafePins } from "@/lib/cafes";
import { fmt, gcal } from "@/lib/fmt";
import ShareMoment from "../ShareMoment";
import Icon from "../Icon";
import { submitStory, withdrawStory } from "../actions";
export const metadata = { title: "My Coffees · Kave" };
const Sec = ({ id, title, icon, n, note, empty, children }) => (
  <section aria-label={title} id={id}>
    <div className="section-h"><h2 className="sec-h"><Icon n={icon} size={20} />{title}{n > 0 ? ` (${n})` : ""}</h2></div>
    {n === 0 ? <div className="empty">{empty}</div> : children}
  </section>
);
// Where a coffee is, always with the next action. Stage 1 = asked, 2 = accepted, 3 = time suggested, 4 = booked, 5 = had.
const STAGES = ["Asked", "Accepted", "Time suggested", "Booked", "Had"];
const Steps = ({ at }) => <ol className="stages" aria-label={"Coffee progress: " + STAGES[at - 1]}>{STAGES.map((l, i) => <li key={l} className={i + 1 < at ? "done" : i + 1 === at ? "now" : ""}>{l}</li>)}</ol>;
export default async function Matches() {
  const s = await auth(); if (!s?.user?.id) redirect("/"); const me = s.user.id;
  const ms = await db.select().from(matches).where(or(eq(matches.a, me), eq(matches.b, me)));
  const ids = ms.map((m) => (m.a === me ? m.b : m.a));
  const others = ids.length ? await db.select({ p: profiles, u: users }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(inArray(profiles.userId, ids)) : [];
  const [mine] = await db.select().from(profiles).where(eq(profiles.userId, me));
  const mids = ms.map((x) => x.id);
  const th = mids.length ? await db.select().from(thanks).where(inArray(thanks.matchId, mids)) : [];
  const msgs = mids.length ? await db.select().from(messages).where(inArray(messages.matchId, mids)) : [];
  const ints = (await db.select().from(intros).where(or(eq(intros.a, me), eq(intros.b, me)))).filter((i) => (i.a === me ? i.aYes : i.bYes) == null);
  const metPeople = ms.filter((x) => x.met === true).map((x) => (x.a === me ? x.b : x.a));
  const sw = await db.select().from(swipes).where(or(eq(swipes.from, me), eq(swipes.to, me)));
  const bl = await db.select().from(blocks).where(or(eq(blocks.from, me), eq(blocks.to, me)));
  const blocked = new Set(bl.map((b) => (b.from === me ? b.to : b.from)));
  const matched = new Set(ids);
  const incoming = sw.filter((x) => x.to === me && x.yes && !blocked.has(x.from) && !sw.some((y) => y.from === me && y.to === x.from));
  const outgoing = sw.filter((x) => x.from === me && x.yes && !matched.has(x.to) && !blocked.has(x.to));
  const nameIds = [...new Set([...ints.flatMap((i) => [i.byId, i.a, i.b]), ...metPeople, ...incoming.map((x) => x.from), ...outgoing.map((x) => x.to)])];
  const people = nameIds.length ? await db.select({ p: profiles, u: users }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(inArray(users.id, nameIds)) : [];
  const names = Object.fromEntries(people.map((r) => [r.u.id, short(r.u.name, r.u.email)]));
  const heads = Object.fromEntries(people.map((r) => [r.u.id, r.p?.headline || ""]));
  let stories = []; try { stories = await client`select id, "matchId", status, spotlight from story where "userId" = ${me}`; } catch {}
  const pins = await cafePins(mine?.city || mine?.neighborhood);
  const near = pins.pins.map((x) => x.name).slice(0, 6);
  const invited = (await db.select({ id: profiles.userId }).from(profiles).where(eq(profiles.invitedBy, me))).length;
  const host = (await headers()).get("host");
  const now = new Date();
  const booked = (m) => m.when && m.status !== "proposed";
  const future = (m) => new Date(m.when) > now;
  // Bucket every match by who needs to act next.
  const upcoming = ms.filter((m) => booked(m) && future(m));
  const needsCheckin = ms.filter((m) => booked(m) && !future(m) && m.met == null);
  const pastDone = ms.filter((m) => booked(m) && !future(m) && m.met != null);
  const theyProposed = ms.filter((m) => m.status === "proposed" && m.proposedBy !== me);
  const iProposed = ms.filter((m) => m.status === "proposed" && m.proposedBy === me);
  const toArrange = ms.filter((m) => !booked(m) && m.status !== "proposed");
  const pendingCount = incoming.length + ints.length + theyProposed.length + toArrange.length + needsCheckin.length;
  const waitingCount = outgoing.length + iProposed.length;
  const place = (mine?.city || mine?.neighborhood || "");
  const Match = ({ m, next, state = "upcoming", share = false }) => {
    const o = others.find((x) => x.p.userId === (m.a === me ? m.b : m.a)); if (!o) return null;
    const oname = short(o.u.name, o.u.email);
    const thread = msgs.filter((x) => x.matchId === m.id).sort((x, y) => x.at - y.at).slice(-5);
    const lastTheirs = thread.length > 0 && thread[thread.length - 1].fromId !== me;
    const dest = encodeURIComponent((m.place || "") + " " + place);
    return (
      <div className={"card state-" + state} key={m.id}>
        <div className="who">
          <a href={"/member/" + o.p.userId}>{o.u.image ? <img src={o.u.image} alt={`Photo of ${oname}`} width="56" height="56" referrerPolicy="no-referrer" /> : <div className="avatar">{(o.u.name || "?")[0]}</div>}</a>
          <div><h2 style={{ margin: 0 }}><a href={"/member/" + o.p.userId} style={{ textDecoration: "none" }}>{oname}</a></h2><p className="role" style={{ margin: 0 }}>{o.p.headline}</p></div>
          <span className="ibs"><IL href={"/member/" + o.p.userId} n="user" label="View profile" />{o.p.linkedinUrl && <IL href={o.p.linkedinUrl} n="linkedin" label="LinkedIn" target="_blank" rel="noopener noreferrer" />}</span>
        </div>
        <Steps at={m.met === true ? 5 : m.status === "proposed" ? 3 : booked(m) ? 4 : 2} />
        {next && <p className={"next" + (state === "action" ? " act" : "")}>{next}</p>}
        {m.status === "proposed" && <div className="meeting"><p className="when">{fmt(m.when)}</p><p className="where">{m.place} · {m.proposedBy === me ? "You suggested this" : "They suggested this"}</p>
          <form action={respond}><input type="hidden" name="id" value={m.id} /><div className="actions">{m.proposedBy !== me && <button name="a" value="accept" className="primary">Accept this time</button>}<button name="a" value="cancel">{m.proposedBy === me ? "Withdraw" : "Decline"}</button></div></form></div>}
        {booked(m) && <>
          <div className="meeting"><p className="when">{fmt(m.when)}</p><p className="where">{m.place}</p></div>
          <div className="ibs row-i">
            {future(m) && m.place && <IL href={"https://www.google.com/maps/dir/?api=1&destination=" + dest} n="pin" label="Directions" target="_blank" rel="noopener noreferrer" />}
            {gcal(m) && <IL href={gcal(m)} n="calendar" label="Add to calendar" />}
            <IL href={`https://wa.me/?text=${encodeURIComponent("Coffee booked on kave https://" + host + "/card/" + m.id)}`} n="share" label="Share on WhatsApp" />
            <IL href={`/card/${m.id}`} n="card" label="Coffee card" />
            <IL href={`/coffee/${m.id}`} n="book" label="Cheat sheet" />
          </div>
          {share && mine?.refCode && <ShareMoment code={mine.refCode} moment="booked" />}
          {m.place && future(m) && <details open={state === "upcoming"}><summary>Map</summary><iframe title={"Map of " + m.place} src={"https://www.google.com/maps?q=" + dest + "&output=embed"} width="100%" height="180" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></details>}
          {m.met == null && !future(m) && <form action={checkIn}><input type="hidden" name="id" value={m.id} />
            <div className="actions"><button name="met" value="yes" className="primary">Yes, we met</button><button name="met" value="no">It didn't happen</button></div></form>}
          {m.met === true && <>
            {th.filter((x) => x.fromId !== me).map((x) => <div key={x.fromId}><p className="why">{x.text}</p>{x.isPublic && !x.hidden && <form action={hideThanks}><input type="hidden" name="id" value={m.id} /><button className="sm">Hide from my profile</button></form>}</div>)}
            {(() => { const st = stories.find((x) => x.matchId === m.id); return st
              ? <div className="meta">Story: {st.status === "pending" ? "in review" : st.status === "rejected" ? "not used" : st.spotlight ? "spotlight" : "approved"}. <form action={withdrawStory} style={{ display: "inline" }}><input type="hidden" name="id" value={st.id} /><button className="linkbtn">Withdraw</button></form></div>
              : <details className="shareopt"><summary><Icon n="story" /> <b>Share the story</b></summary>
                  <form action={submitStory}><input type="hidden" name="id" value={m.id} />
                    <label>What made it good?<textarea name="body" rows={3} minLength={20} maxLength={600} required placeholder="A line or two. Skip their name unless they agree." /></label>
                    <label className="check"><input type="checkbox" name="consentStory" required /><span>Kave may share this after reviewing it.</span></label>
                    <label className="check"><input type="checkbox" name="consentDetails" /><span>Include my name, headline and photo. Otherwise anonymous.</span></label>
                    <button className="primary">Send my story</button></form></details>; })()}
            {mine?.refCode && <ShareMoment code={mine.refCode} moment="coffee" />}
            {!th.some((x) => x.fromId === me) && <form action={sendThanks}><input type="hidden" name="id" value={m.id} /><input id={"thanks-" + m.id} name="text" maxLength={140} placeholder="Say thanks in one line" required /><label className="check"><input type="checkbox" name="public" />Show on their profile</label><button className="primary">Send thanks</button></form>}
          </>}
          {m.met === false && <p className="meta">Thanks for checking in.</p>}
        </>}
        {!booked(m) && m.status !== "proposed" && <BookForm id={m.id} cafes={near} schedule={schedule} hood={place} center={pins.center} pins={pins.pins} />}
        {m.met == null && <>
          <MessageDetails id={m.id} count={thread.length}><summary>Messages{thread.length > 0 ? ` (${thread.length})` : ""}</summary>
            <div className="thread">{thread.map((x) => <p key={x.id} className={x.fromId === me ? "" : "theirs"}><b>{x.fromId === me ? "You" : oname}:</b> {x.text}</p>)}</div>
            <p className="meta">Keep the coordination here on Kave. If plans change, message each other here so the details stay with your coffee.</p>
            <MsgForm id={m.id} />
          </MessageDetails>
          <details><summary>Topics to get you talking</summary><ul>{starters(mine, o.p).map((q) => <li key={q}>{q}</li>)}</ul></details>
        </>}
        <div className="tools"><form action={blockUser.bind(null, o.p.userId, "block")}><button className="linkbtn">Block</button></form><form action={blockUser.bind(null, o.p.userId, "report")}><button className="linkbtn">Report</button></form></div>
      </div>
    );
  };
  const Req = ({ x, who, state = "action", children }) => (
    <div className={"card state-" + state} key={x}><p style={{ margin: 0 }}><b>{names[who] || "Someone"}</b>{heads[who] ? <small> · {heads[who]}</small> : null}</p>{children}</div>
  );
  const upcomingSorted = [...upcoming].sort((a, b) => new Date(a.when) - new Date(b.when));
  return (
    <main>
      <Nav />
      <h1 className="title">My Coffees</h1>
      <div className="summary" role="group" aria-label="Jump to section">
        <a href="#action" className={pendingCount > 0 ? "hot" : ""} aria-label={`${pendingCount} need attention`}><Icon n="bell" /> <b>{pendingCount}</b></a>
        <a href="#upcoming" aria-label={`${upcoming.length} upcoming`}><Icon n="calendar" /> <b>{upcoming.length}</b></a>
        <a href="#waiting" aria-label={`${waitingCount} waiting for reply`}><Icon n="hourglass" /> <b>{waitingCount}</b></a>
        <a href="#past" aria-label={`${pastDone.length} past coffees`}><Icon n="history" /> <b>{pastDone.length}</b></a>
      </div>
      <p className="meta"><Icon n="coffee" /> {ms.filter((x) => x.met === true).length} · <a href="/invite"><Icon n="users" /> {invited}</a></p>
      <datalist id="cafes">{near.map((c) => <option key={c} value={c} />)}</datalist>

      <Sec id="action" icon="bell" title="Needs Attention" n={pendingCount} empty={<>Nothing needs you. <a href="/discover">Find someone</a></>}>
        {incoming.map((x) => <Req key={x.from} x={x.from} who={x.from}><p className="next act"><Icon n="coffee" /> {names[x.from] || "Someone"} asked for a coffee. Say yes, then pick a time.</p>
          <div className="actions"><form action={swipe.bind(null, x.from, true)}><button className="primary">Accept</button></form><form action={swipe.bind(null, x.from, false)}><button>Not now</button></form></div></Req>)}
        {ints.map((i) => { const other = i.a === me ? i.b : i.a; return (
          <div className="card state-action" key={i.id}><p className="next act">{names[i.byId]} thinks you'd get on with {names[other]}.{i.note ? ` "${i.note}"` : ""}</p>
            <div className="actions"><form action={answerIntro}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="yes" value="1" /><button className="primary">Yes, intro us</button></form>
              <form action={answerIntro}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="yes" value="0" /><button>Pass</button></form></div></div>); })}
        {theyProposed.map((m) => <Match key={m.id} m={m} state="action" next="They suggested a time. Accept or suggest another." />)}
        {toArrange.map((m) => <Match key={m.id} m={m} state="action" next="Matched. Suggest a café and time." />)}
        {needsCheckin.map((m) => <Match key={m.id} m={m} state="action" next="Did your coffee happen?" />)}
      </Sec>

      <Sec id="upcoming" icon="calendar" title="Upcoming" n={upcoming.length} empty={<>No coffees booked yet.</>}>
        {upcomingSorted.map((m, i) => <Match key={m.id} m={m} state="upcoming" share={i === 0} next={i === 0 ? "Booked. We'll remind you the day before." : "Booked."} />)}
      </Sec>

      <Sec id="waiting" icon="hourglass" title="Waiting for Reply" n={waitingCount} empty={<>Not waiting on anyone.</>}>
        {outgoing.map((x) => <Req key={x.to} x={x.to} who={x.to} state="waiting"><Steps at={1} /><p className="next">Waiting for their reply.</p></Req>)}
        {iProposed.map((m) => <Match key={m.id} m={m} state="waiting" next="Waiting for them to confirm." />)}
      </Sec>

      <Sec id="past" icon="history" title="Past Coffees" n={pastDone.length} empty={<>No past coffees yet.</>}>
        {metPeople.length > 1 && <details className="card"><summary><b>Introduce two people you've met</b></summary>
          <form action={makeIntro}>
            <label>Person one<select name="a">{metPeople.map((id) => <option key={id} value={id}>{names[id]}</option>)}</select></label>
            <label>Person two<select name="b">{metPeople.map((id) => <option key={id} value={id}>{names[id]}</option>)}</select></label>
            <label>Why they'd click (optional)<input name="note" maxLength={200} /></label><button className="primary">Send introduction</button>
          </form></details>}
        {[...pastDone].sort((a, b) => new Date(b.when) - new Date(a.when)).map((m) => <Match key={m.id} m={m} state="past" />)}
      </Sec>
    </main>
  );
}
