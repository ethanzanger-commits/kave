import Prompts from "../Prompts";
import Nav from "../Nav";
import { short } from "@/lib/leaders";
import { auth } from "@/auth";
import { db } from "@/db";
import { profiles, users, matches, thanks, messages, intros, swipes, blocks } from "@/schema";
import { eq, or, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { schedule, blockUser, checkIn, sendThanks, respond, sendMessage, makeIntro, answerIntro, swipe, hideThanks } from "../actions";
import BookForm from "../BookForm";
import { starters } from "@/lib/match";
import { cafePins } from "@/lib/cafes";
import { fmt, gcal } from "@/lib/fmt";
export const metadata = { title: "My Coffees · Kave" };
const Sec = ({ id, title, n, note, empty, children }) => (
  <section aria-label={title} id={id}>
    <div className="section-h"><h2>{title}{n > 0 ? ` (${n})` : ""}</h2>{note && <small>{note}</small>}</div>
    {n === 0 ? <div className="empty">{empty}</div> : children}
  </section>
);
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
  const Match = ({ m, next, state = "upcoming" }) => {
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
        </div>
        {next && <p className={"next" + (state === "action" ? " act" : "")}>{next}</p>}
        {m.status === "proposed" && <div className="meeting"><p className="when">{fmt(m.when)}</p><p className="where">{m.place} · {m.proposedBy === me ? "You suggested this" : "They suggested this"}</p>
          <form action={respond}><input type="hidden" name="id" value={m.id} /><div className="actions">{m.proposedBy !== me && <button name="a" value="accept" className="primary">Accept this time</button>}<button name="a" value="cancel">{m.proposedBy === me ? "Withdraw" : "Decline"}</button></div></form></div>}
        {booked(m) && <>
          <div className="meeting"><p className="when">{fmt(m.when)}</p><p className="where">{m.place}</p></div>
          <div className="links-row">
            {future(m) && m.place && <a href={"https://www.google.com/maps/dir/?api=1&destination=" + dest} target="_blank" rel="noopener noreferrer">Get directions</a>}
            {gcal(m) && <a href={gcal(m)}>Add to calendar</a>}
            <a href={`https://wa.me/?text=${encodeURIComponent("Coffee booked on kave https://" + host + "/card/" + m.id)}`}>Share on WhatsApp</a>
            <a href={`/card/${m.id}`}>Coffee card</a>
            <a href={`/coffee/${m.id}`}>Cheat sheet</a>
          </div>
          {m.place && future(m) && <details open={state === "upcoming"}><summary>Map</summary><iframe title={"Map of " + m.place} src={"https://www.google.com/maps?q=" + dest + "&output=embed"} width="100%" height="180" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></details>}
          {m.met == null && !future(m) && <form action={checkIn}><input type="hidden" name="id" value={m.id} />
            <div className="actions"><button name="met" value="yes" className="primary">Yes, we met</button><button name="met" value="no">It didn't happen</button></div></form>}
          {m.met === true && <>
            {th.filter((x) => x.fromId !== me).map((x) => <div key={x.fromId}><p className="why">{x.text}</p>{x.isPublic && !x.hidden && <form action={hideThanks}><input type="hidden" name="id" value={m.id} /><button className="sm">Hide from my profile</button></form>}</div>)}
            {!th.some((x) => x.fromId === me) && <form action={sendThanks}><input type="hidden" name="id" value={m.id} /><label htmlFor={"thanks-" + m.id}>Say thanks</label><input id={"thanks-" + m.id} name="text" maxLength={140} placeholder="Say thanks in one line" required /><label className="check"><input type="checkbox" name="public" />Also show it on their profile</label><button className="primary">Send thanks</button></form>}
            <p className="hint">Enjoyed it? <a href="/invite">Invite someone who'd enjoy a coffee like this</a>.</p>
          </>}
          {m.met === false && <p className="meta">Thanks for checking in.</p>}
        </>}
        {!booked(m) && m.status !== "proposed" && <BookForm id={m.id} cafes={near} schedule={schedule} hood={place} center={pins.center} pins={pins.pins} />}
        {o.p.about && !booked(m) && m.status !== "proposed" && <p className="meta">{o.p.about}</p>}
        {!(m.met != null) && <Prompts p={o.p} />}
        {m.met == null && <>
          <details open={lastTheirs}><summary>Messages{thread.length > 0 ? ` (${thread.length})` : ""}</summary>
            <div className="thread">{thread.map((x) => <p key={x.id} className={x.fromId === me ? "" : "theirs"}><b>{x.fromId === me ? "You" : oname}:</b> {x.text}</p>)}</div>
            <form action={sendMessage}><input type="hidden" name="id" value={m.id} /><label htmlFor={"msg-" + m.id} className="hint" style={{ fontWeight: 400 }}>Say hi, one line</label><input id={"msg-" + m.id} name="text" maxLength={500} placeholder="Say hi, one line" required /><button>Send message</button></form>
          </details>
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
        <a href="#action" className={pendingCount > 0 ? "hot" : ""}><b>{pendingCount}</b> action needed</a>
        <a href="#upcoming"><b>{upcoming.length}</b> upcoming</a>
        <a href="#waiting"><b>{waitingCount}</b> waiting</a>
        <a href="#past"><b>{pastDone.length}</b> past</a>
      </div>
      <p className="meta">{ms.filter((x) => x.met === true).length} had so far · <a href="/invite">{invited} {invited === 1 ? "friend" : "friends"} invited</a></p>
      {near.length > 0 && <p className="hint">Cafés near {place}: {near.join(", ")}. Map data © OpenStreetMap contributors</p>}
      <datalist id="cafes">{near.map((c) => <option key={c} value={c} />)}</datalist>

      <Sec id="action" title="Action needed" n={pendingCount} note="Waiting on you" empty={<><b>Nothing waiting on you.</b> Head to <a href="/discover">Discover</a> to meet someone new.</>}>
        {incoming.map((x) => <Req key={x.from} x={x.from} who={x.from}><p className="next act">{names[x.from] || "Someone"} would like to meet for coffee.</p>
          <div className="actions"><form action={swipe.bind(null, x.from, true)}><button className="primary">Accept</button></form><form action={swipe.bind(null, x.from, false)}><button>Not now</button></form></div></Req>)}
        {ints.map((i) => { const other = i.a === me ? i.b : i.a; return (
          <div className="card state-action" key={i.id}><p className="next act">{names[i.byId]} thinks you'd get on with {names[other]}.{i.note ? ` "${i.note}"` : ""}</p>
            <div className="actions"><form action={answerIntro}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="yes" value="1" /><button className="primary">Yes, intro us</button></form>
              <form action={answerIntro}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="yes" value="0" /><button>Pass</button></form></div></div>); })}
        {theyProposed.map((m) => <Match key={m.id} m={m} state="action" next="They suggested a time. Accept it or decline." />)}
        {toArrange.map((m) => <Match key={m.id} m={m} state="action" next="It's a match. Pick a café and a time." />)}
        {needsCheckin.map((m) => <Match key={m.id} m={m} state="action" next="Did your coffee happen?" />)}
      </Sec>

      <Sec id="upcoming" title="Upcoming coffees" n={upcoming.length} empty={<><b>No coffees booked yet.</b> Once you and a match agree on a time, it shows up here with directions and a calendar link.</>}>
        {upcomingSorted.map((m, i) => <Match key={m.id} m={m} state="upcoming" next={i === 0 ? "Next up. See you there." : "Booked."} />)}
      </Sec>

      <Sec id="waiting" title="Waiting for replies" n={waitingCount} note="Nothing to do but wait" empty={<><b>You're not waiting on anyone.</b> Requests you send and times you suggest appear here.</>}>
        {outgoing.map((x) => <Req key={x.to} x={x.to} who={x.to} state="waiting"><p className="meta" style={{ margin: ".2rem 0 0" }}>You asked for a coffee. We'll email you when they reply.</p></Req>)}
        {iProposed.map((m) => <Match key={m.id} m={m} state="waiting" next="Waiting for them to accept your time." />)}
      </Sec>

      <Sec id="past" title="Past coffees" n={pastDone.length} empty={<><b>No past coffees yet.</b> After you meet, you can say thanks and introduce two people you've met.</>}>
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
