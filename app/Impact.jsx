import { client } from "@/db";
import { impactFor } from "@/lib/impact";
import { ACHIEVEMENTS } from "@/lib/rewards";
import ShareMoment from "./ShareMoment";
import Icon from "./Icon";
// Your Kave Impact: coffees that happened, friends who joined and finished the basics, and the achievements those add up to.
export default async function Impact({ id, code, full = false }) {
  let i; try { i = await impactFor(client, id); } catch { return null; }
  const Stat = ({ n, l, i }) => <div><Icon n={i} /><b>{n}</b><span>{l}</span></div>;
  return (
    <section className="card impact" aria-label="Your Kave impact">
      <h2>Your Kave impact</h2>
      <div className="stats3">
        <Stat i="coffee" n={i.coffees} l="coffees" />
        <Stat i="users" n={i.friends} l="friends joined" />
        <Stat i="award" n={i.earned.length} l="badges" />
      </div>
      {i.next && <p className="meta"><Icon n="arrow" /> {i.next.name}: {i.next.friends} friends, {i.next.coffees} {i.next.coffees === 1 ? "coffee" : "coffees"}</p>}
      <ul className="ach">{ACHIEVEMENTS.map((a) => { const on = i.earned.some((e) => e.slug === a.slug); return (
        <li key={a.slug} className={on ? "on" : ""}><img className="badgeimg" src={`/badges/${a.slug}.svg`} alt="" width="48" height="48" /><div><b>{a.name}</b>{on && <> <Icon n="check" label="Earned" /></>}<br /><small>{a.friends} friends · {a.coffees} {a.coffees === 1 ? "coffee" : "coffees"}</small></div></li>); })}</ul>
      {i.milestone > 0 && code && <ShareMoment code={code} moment="milestone" n={i.milestone} title={i.milestone === 1 ? "First coffee" : `${i.milestone} coffees`} />}
      {full && code && <ShareMoment code={code} moment="invite" open title="Invite someone" />}
      {!full && <p className="meta"><a href="/invite"><Icon n="users" /> Invite friends</a></p>}
    </section>
  );
}
