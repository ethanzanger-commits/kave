import Nav from "../../Nav";
import MsgForm from "../../MsgForm";
import ReadMarker from "./ReadMarker";
import { auth } from "@/auth";
import { db } from "@/db";
import { profiles, users, matches, messages } from "@/schema";
import { eq } from "drizzle-orm";
import { redirect, notFound } from "next/navigation";
import { short } from "@/lib/leaders";
export const metadata = { title: "Conversation · Kave" };

export default async function ConversationPage({ params }) {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const { id } = await params;
  const me = s.user.id;
  const [match] = await db.select().from(matches).where(eq(matches.id, id));
  if (!match || (match.a !== me && match.b !== me)) notFound();
  const otherId = match.a === me ? match.b : match.a;
  const [person] = await db.select({ p: profiles, u: users }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(users.id, otherId));
  if (!person) notFound();
  const thread = await db.select().from(messages).where(eq(messages.matchId, id));
  thread.sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0));
  const name = short(person.u.name, person.u.email);
  return <main>
    <Nav />
    <ReadMarker id={id} />
    <a className="inbox-back" href="/inbox">← All conversations</a>
    <header className="conversation-head">
      <a href={"/member/" + otherId} className="inbox-avatar">{person.u.image ? <img src={person.u.image} alt="" /> : (name || "?").slice(0,1)}</a>
      <div><h1>{name}</h1><p>{person.p?.headline || "Kave member"}</p></div>
      <a className="conversation-profile" href={"/member/" + otherId}>View profile</a>
    </header>
    <section className="conversation" aria-label={"Conversation with " + name}>
      {thread.length ? thread.map((m) => <div key={m.id} className={"bubble-wrap " + (m.fromId === me ? "mine" : "theirs")}><p className="bubble">{m.text}</p><time>{m.at ? new Date(m.at).toLocaleString("en-IL", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }) : ""}</time></div>) : <p className="conversation-empty">Say hello and get the conversation started.</p>}
    </section>
    <div className="conversation-compose"><MsgForm id={id} /></div>
  </main>;
}
