import { auth } from "@/auth";
import { db, client } from "@/db";
import { profiles, users } from "@/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { missing } from "@/lib/complete";
import ShareMoment from "../ShareMoment";
import Icon from "../Icon";
import WelcomeFaces from "./WelcomeFaces";
import { homeFaces } from "@/lib/social";
import { short } from "@/lib/leaders";
export const metadata = { title: "You're in · Kave" };
export default async function Welcome() {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id));
  const [u] = await db.select().from(users).where(eq(users.id, s.user.id));
  if (missing(p, u?.image).length) redirect("/profile");
  const faces = await homeFaces(client).catch(() => []);
  const otherMembers = faces.filter((f) => f.id !== s.user.id).map((f) => ({ id: f.id, displayName: short(f.name, f.email), headline: f.headline }));
  return (
    <main>
      <p className="logo">kave<span>.</span></p>
      <h1>You're in{s.user.name ? `, ${s.user.name.split(" ")[0]}` : ""}.</h1>
      <p className="lead">Your profile is live.</p>
      <a className="btn accent" href="/discover"><Icon n="coffee" /> Meet your first pick</a>
      {otherMembers.length > 0 ? <WelcomeFaces profiles={otherMembers} /> : <p className="welcome-community-note">Your next good conversation starts with the people joining Kave across Israel.</p> }
      {p.refCode && <ShareMoment code={p.refCode} moment="profile" />}
      <p className="meta"><a href="/profile#more"><Icon n="user" /> Add more about you</a> · <a href="/how-to">How it works</a></p>
    </main>
  );
}
