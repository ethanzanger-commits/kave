import Nav from "../Nav";
import { auth } from "@/auth";
import { db, client } from "@/db";
import { profiles, users } from "@/schema";
import { and, eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { short } from "@/lib/leaders";
import { memberIds } from "@/lib/members";
import Impact from "../Impact";
export const metadata = { title: "Invite and impact · Kave" };
export default async function Invite() {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const [me] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id));
  if (!me?.refCode) redirect("/profile");
  const ok = await memberIds(client);
  const joined = (await db.select({ id: users.id, name: users.name, email: users.email }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(or(eq(users.referredBy, s.user.id), eq(profiles.invitedBy, s.user.id)))).filter((j) => ok.has(j.id) && j.id !== s.user.id);
  return (
    <main>
      <Nav />
      <p className="kicker">Invite</p>
      <h1 className="display">Your network is better over coffee.</h1>
      <p className="lead">Know someone who should be on Kave? Bring them along. Achievements come from friends who join and coffees that happen, not from clicks.</p>
      <Impact id={s.user.id} code={me.refCode} full />
      {joined.length > 0 && <p className="meta">Joined through you: {joined.map((j) => short(j.name, j.email)).join(", ")}</p>}
    </main>
  );
}
