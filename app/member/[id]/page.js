import { auth } from "@/auth";
import { db, client } from "@/db";
import { profiles, users, swipes, matches } from "@/schema";
import { and, eq, or } from "drizzle-orm";
import { redirect, notFound } from "next/navigation";
import Nav from "../../Nav";
import Flair from "../../Flair";
import { IL } from "../../Icons";
import { swipe, blockUser, toggleSave } from "../../actions";
import { winnerMap, isNewProfile, short } from "@/lib/leaders";
import { reasons } from "@/lib/match";
import { track } from "@/lib/track";
import { overlap, AVAIL } from "@/lib/avail";
import { cityOf } from "@/lib/place";
import { endorsementsFor } from "@/lib/social";
export async function generateMetadata() { return { title: "Member · Kave", robots: { index: false } }; }
export default async function Member({ params }) {
  const { id } = await params;
  const s = await auth(); if (!s?.user?.id) redirect("/"); const me = s.user.id;
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, id));
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!p || !p.ageOk || !u) notFound();
  const [mine] = await db.select().from(profiles).where(eq(profiles.userId, me));
  const mineSw = (await db.select().from(swipes).where(and(eq(swipes.from, me), eq(swipes.to, id))))[0];
  const theirSw = (await db.select().from(swipes).where(and(eq(swipes.from, id), eq(swipes.to, me))))[0];
  const [m] = await db.select().from(matches).where(or(and(eq(matches.a, me), eq(matches.b, id)), and(eq(matches.a, id), eq(matches.b, me))));
  const win = await winnerMap(client);
  const endorse = await endorsementsFor(client, id).catch(() => []);
  const [sv] = await client`select 1 as x from saved where "userId" = ${me} and "targetId" = ${id}`.catch(() => []);
  const labels = Object.fromEntries(AVAIL);
  const common = overlap(mine || {}, p);
  const name = short(u.name, u.email);
  const freeNow = p.freeUntil && p.freeUntil > new Date();
  const avail = (p.availability || []).map((k) => (labels[k] || "").toLowerCase()).filter(Boolean);
  const first = name.split(" ")[0];
  if (id !== me) await track(me, "profile_opened");
  const why = id !== me ? reasons(mine || {}, p) : [];
  const quiet = { style: { display: "inline" } };
  const other = id !== me;
  const fresh = other && !m && !mineSw?.yes; // fresh: the ask lives in a side panel on desktop and a sticky bar on mobile
  const askBox = id === me ? <p><a href="/profile">Edit your profile</a></p>
    : m ? <a className="cta" href="/matches">You're matched. Open your coffee</a>
    : mineSw?.yes ? <p className="why">You've asked {first} for a coffee. We'll email you when they reply.</p>
    : theirSw?.yes && !mineSw ? <div><h2>{first} would like a coffee with you</h2><p>Say yes and you can pick a café and a time together.</p><div className="actions"><form action={swipe.bind(null, id, true)}><button className="primary">Accept</button></form><form action={swipe.bind(null, id, false)}><button>Not now</button></form></div></div>
    : <div><h2>Meet {first} for coffee</h2><p>They'll see your request and can say yes or not now. If it's a yes, you choose a public café and a time together.</p><div className="actions"><form action={swipe.bind(null, id, true)}><button className="accent">Ask for a coffee</button></form><form action={swipe.bind(null, id, false)}><button>Not now</button></form></div></div>;
  return (
    <main className="wide">
      <Nav />
      <article className="profile split">
        <div className="photo">
          {u.image ? <img src={`/api/photo/${id}`} alt={`Photo of ${name}`} loading="eager" decoding="async" className="portrait" /> : <div className="avatar">{name[0]}</div>}
          {other && <div className={"side-card" + (fresh ? " desk" : "")}>{askBox}</div>}
        </div>
        <div className="body">
          <h1 className="title" style={{ marginTop: 0 }}>{name}</h1>
          <p className="role" style={{ fontSize: "1.1rem" }}>{[p.headline, p.company].filter(Boolean).join(" at ")}</p>
          {(m || !other) && p.linkedinUrl && <p className="ibs" style={{ marginLeft: 0 }}><IL href={p.linkedinUrl} n="linkedin" label="LinkedIn" target="_blank" rel="noopener noreferrer" /></p>}
          <ul className="facts">{[cityOf(p), p.industry].filter(Boolean).map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="chips"><Flair cats={win[id]} isNew={isNewProfile(p)} />{freeNow && <span className="chip live">Free this week</span>}</p>
          {other && <section className="reasons" aria-label="Why you two should meet"><h3>Why you two should meet</h3>
            {why.length === 0 && common.length === 0 ? <p>You don't overlap on anything yet, which is the point: someone outside your usual circle.</p>
              : <dl>{why.map((r) => <div key={r.k}><dt>{r.k}</dt><dd>{r.t}</dd></div>)}{common.length > 0 && <div><dt>Both free</dt><dd>{common.join(", ")}.</dd></div>}</dl>}</section>}
          {p.about && <p style={{ fontSize: "1.1rem", maxWidth: "36rem", margin: "var(--s3) 0" }}>{p.about}</p>}
          {(p.workingOn || p.canHelp || p.lookingFor) ? <div className="said">
            {p.workingOn && <section><h2>{other ? `What ${first} does` : "What you do"}</h2><p>{p.workingOn}</p></section>}
            {p.canHelp && <section><h2>{other ? `What ${first} can offer` : "What you can offer"}</h2><p>{p.canHelp}</p></section>}
            {p.lookingFor && <section><h2>{other ? `What ${first} wants to learn` : "What you want to learn"}</h2><p>{p.lookingFor}</p></section>}
          </div> : !p.about && <p className="meta">{other ? `${first} hasn't added more yet. A coffee is a good way to find out.` : <>Add a few lines about what you do, offer and want to learn. <a href="/profile#more">Add them</a></>}</p>}
          {(p.skills || []).length > 0 && <p className="chips">{p.skills.slice(0, 8).map((x) => <span className="chip" key={x}>{x}</span>)}</p>}
          {avail.length > 0 && <p className="meta">Usually free for coffee {avail.join(", ")}.</p>}
          {endorse.length > 0 && <section><h2>What people say</h2>{endorse.map((e, i) => <p key={i} className="sharemsg">&ldquo;{e.text}&rdquo; <small>{short(e.name, e.email)}</small></p>)}</section>}
          {!other && askBox}
          {fresh && <div className="sticky bleed" id="ask-bar"><div className="actions"><form action={swipe.bind(null, id, true)}><button className="accent">{theirSw?.yes ? "Accept coffee" : "Ask for a coffee"}</button></form><form action={swipe.bind(null, id, false)}><button>Not now</button></form></div></div>}
          {other && <form action={toggleSave.bind(null, id)}><button className="sm">{sv ? "Saved. Tap to remove" : "Save for later"}</button></form>}
          {other && <div className="meta"><form action={blockUser.bind(null, id, "report")} {...quiet}><button className="linkbtn">Report</button></form>{" or "}<form action={blockUser.bind(null, id, "block")} {...quiet}><button className="linkbtn">block this member</button></form></div>}
        </div>
      </article>
    </main>
  );
}
