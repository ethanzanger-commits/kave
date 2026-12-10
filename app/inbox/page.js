import Nav from "../Nav";
import { auth } from "@/auth";
import { db } from "@/db";
import { profiles, users, matches, messages } from "@/schema";
import { eq, or, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { short } from "@/lib/leaders";
export const metadata = { title: "Inbox · Kave" };

export default async function InboxPage() {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const me = s.user.id;
  const rows = await db.select().from(matches).where(or(eq(matches.a, me), eq(matches.b, me)));
  const ids = rows.map((m) => m.id);
  const otherIds = [...new Set(rows.map((m) => m.a === me ? m.b : m.a))];
  const people = otherIds.length ? await db.select({ p: profiles, u: users }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(inArray(users.id, otherIds)) : [];
  const byId = Object.fromEntries(people.map((x) => [x.u.id, x]));
  const all = ids.length ? await db.select().from(messages).where(inArray(messages.matchId, ids)) : [];
  const conversations = rows.map((m) => {
    const otherId = m.a === me ? m.b : m.a, person = byId[otherId];
    const thread = all.filter((x) => x.matchId === m.id).sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0));
    return { id: m.id, otherId, person, last: thread[thread.length - 1], unread: thread.filter((x) => x.fromId !== me && !x.readAt).length, count: thread.length };
  }).filter((x) => x.person).sort((a, b) => new Date(b.last?.at || 0) - new Date(a.last?.at || 0));
  const unreadTotal = conversations.reduce((n, x) => n + x.unread, 0);
  return <main>
    <Nav />
    <div className="inbox-head"><div><p className="eyebrow">THE KAVE COMMUNITY</p><h1 className="title">Your inbox</h1><p className="lede">Good conversations make good coffees.</p></div>{unreadTotal > 0 && <span className="inbox-total">{unreadTotal} unread</span>}</div>
    {conversations.length ? <div className="inbox-list">
      {conversations.map((c) => {
        const name = short(c.person.u.name, c.person.u.email);
        const mine = c.last?.fromId === me;
        return <a className={"inbox-row" + (c.unread ? " is-unread" : "")} href={"/inbox/" + c.id} key={c.id}>
          <span className="inbox-avatar">{c.person.u.image ? <img src={c.person.u.image} alt="" /> : (name || "?").slice(0,1)}</span>
          <span className="inbox-copy"><span className="inbox-name">{name}{c.unread > 0 && <i>{c.unread}</i>}</span><span className="inbox-preview">{c.last ? (mine ? "You: " : "") + c.last.text : "Start the conversation"}</span></span>
          <span className="inbox-date">{c.last?.at ? new Date(c.last.at).toLocaleDateString("en-IL", { day:"numeric", month:"short" }) : ""}</span>
        </a>;
      })}
    </div> : <section className="inbox-empty"><span className="inbox-coffee">☕</span><h2>A little quiet in here.</h2><p>Your conversations with Kave matches will show up here. Find someone interesting and start with a hello.</p><a className="primary" href="/discover">Discover people</a></section>}
  </main>;
}
