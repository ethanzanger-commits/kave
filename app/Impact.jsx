import { client } from "@/db";
import { impactFor } from "@/lib/impact";
import { ACHIEVEMENTS } from "@/lib/rewards";
import ShareMoment from "./ShareMoment";
// Your Kave Impact: coffees that happened, friends who joined and finished the basics, and the achievements those add up to.
export default async function Impact({ id, code, full = false }) {
  let i; try { i = await impactFor(client, id); } catch { return null; }
  const Stat = ({ n, l }) => <div><b>{n}</b><span>{l}</span></div>;
  return (
    <section className="card impact" aria-label="Your Kave impact">
      <h2>Your Kave impact</h2>
      <div className="stats3">
        <Stat n={i.coffees} l={i.coffees === 1 ? "coffee had" : "coffees had"} />
        <Stat n={i.friends} l={i.friends === 1 ? "friend joined" : "friends joined"} />
        <Stat n={i.earned.length} l={i.earned.length === 1 ? "achievement" : "achievements"} />
      </div>
      {i.next && <p className="meta">Next: <b>{i.next.name}</b>. {i.next.blurb} You have {i.friends} {i.friends === 1 ? "friend" : "friends"} and {i.coffees} {i.coffees === 1 ? "coffee" : "coffees"} so far.</p>}
      <ul className="ach">{ACHIEVEMENTS.map((a) => { const on = i.earned.some((e) => e.slug === a.slug); return (
        <li key={a.slug} className={on ? "on" : ""}><img className="badgeimg" src={`/badges/${a.slug}.svg`} alt="" width="48" height="48" /><div><b>{a.name}</b>{on ? " · earned" : ""}<br /><small>{a.blurb} {a.perk}.</small></div></li>); })}</ul>
      {i.milestone > 0 && code && <ShareMoment code={code} moment="milestone" n={i.milestone} title={`Mark your ${i.milestone === 1 ? "first coffee" : i.milestone + " coffees"}`} />}
      {full && code && <ShareMoment code={code} moment="invite" open title="Invite someone to Kave" />}
      {!full && <p className="meta"><a href="/invite">Invite friends and see your impact</a></p>}
    </section>
  );
}
