import { auth } from "@/auth";
import { db } from "@/db";
import { profiles, users } from "@/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { missing } from "@/lib/complete";
import ShareMoment from "../ShareMoment";
export const metadata = { title: "You're in · Kave" };
export default async function Welcome() {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id));
  const [u] = await db.select().from(users).where(eq(users.id, s.user.id));
  if (missing(p, u?.image).length) redirect("/profile");
  return (
    <main>
      <p className="logo">kave<span>.</span></p>
      <h1>You're in{s.user.name ? `, ${s.user.name.split(" ")[0]}` : ""}.</h1>
      <p className="lead">Your profile is live. Kave has someone in mind for you.</p>
      <a className="btn accent" href="/discover">See who we'd introduce you to</a>
      {p.refCode && <ShareMoment code={p.refCode} moment="profile" />}
      <p className="meta">Add more about you whenever you like, it makes introductions better. <a href="/profile">Edit my profile</a> · <a href="/how-to">How it works</a></p>
    </main>
  );
}
