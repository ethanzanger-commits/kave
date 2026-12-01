import { isAdmin } from "@/lib/isAdmin";
import { auth } from "@/auth";
import { db } from "@/db";
import { profiles, matches, swipes, blocks } from "@/schema";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { loadDemo } from "../actions";
import AdminNav from "./AdminNav";
import { client } from "@/db";
import { memberCount, accountCount } from "@/lib/members";
const n = async (q) => Number((await q)[0].c);
export default async function Admin() {
  const s = await auth(); if (!s?.user?.id) redirect("/login");
  if (!isAdmin(s.user.email)) {
    // Say why instead of bouncing silently. Shows only the visitor's own (masked) email and whether ADMIN_EMAIL is set.
    const em = s.user.email || "", [l, d] = em.split("@"), mask = em ? `${l.slice(0, 2)}***@${d}` : "no email on this session";
    const admins = String(process.env.ADMIN_EMAIL || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    const sameName = !!em && admins.some((a) => a.split("@")[0] === l.toLowerCase());
    return <main><h1>Not an admin</h1><p>You're signed in as <b>{mask}</b>.</p>
      <p>{admins.length === 0 ? "ADMIN_EMAIL is not set for this deployment. Add it in Vercel (Production) and redeploy." : sameName ? "ADMIN_EMAIL has an address with the same name but a different email provider. Sign in with that email, or add this one to ADMIN_EMAIL." : "This email isn't in ADMIN_EMAIL. Sign in with the admin email, or add this one (comma separated) and redeploy."}</p>
      <p className="meta"><a href="/profile">Back to Kave</a></p></main>;
  }
  const real = await memberCount(client), accounts = await accountCount(client);
  const demo = await n(db.select({ c: sql`count(*)` }).from(profiles).where(eq(profiles.isDemo, true)));
  const ms = await n(db.select({ c: sql`count(*)` }).from(matches));
  const booked = await n(db.select({ c: sql`count(*)` }).from(matches).where(sql`${matches.when} is not null and coalesce(${matches.status}, 'confirmed') = 'confirmed'`));
  const met = await n(db.select({ c: sql`count(*)` }).from(matches).where(eq(matches.met, true)));
  const reports = await n(db.select({ c: sql`count(*)` }).from(blocks).where(eq(blocks.reason, "report")));
  const active = await n(db.select({ c: sql`count(distinct ${swipes.from})` }).from(swipes));
  return (
    <main><AdminNav /><h1>Admin</h1>
      <p><a href="/admin/analytics">Analytics dashboard</a> · <a href="/admin/stories">Coffee stories</a></p>
      <p>Members: {real} · Registered accounts: {accounts} · Demo people: {demo}</p>
      <p>Matches: {ms} · Coffees booked: {booked}</p>
      <p>Coffees that happened: {met} · Open reports: {reports}</p>
      <p>Coffees per active user: {active ? (booked / active).toFixed(2) : "0"}</p>
      <form action={loadDemo}><button className="primary">Load 30 demo people</button></form></main>
  );
}
