import { isAdmin } from "@/lib/isAdmin";
import { auth } from "@/auth";
import { db } from "@/db";
import { profiles } from "@/schema";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import AdminNav from "./AdminNav";
import AdminAssistant from "./AdminAssistant";
import { client } from "@/db";
import { memberCount, accountCount } from "@/lib/members";
import { communityStats } from "@/lib/community";
import { activeUsers } from "@/lib/growth";

const Metric = ({ label, value, detail }) => (
  <section className="admin-metric">
    <span>{label}</span>
    <strong>{value}</strong>
    {detail && <small>{detail}</small>}
  </section>
);
const safeNumber = (value) => Number(value || 0);
export default async function Admin() {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  if (!isAdmin(s.user.email)) {
    const em = s.user.email || "", [l, d] = em.split("@"), mask = em ? `${l.slice(0, 2)}***@${d}` : "no email on this session";
    const admins = String(process.env.ADMIN_EMAIL || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    const sameName = !!em && admins.some((a) => a.split("@")[0] === l.toLowerCase());
    return <main><h1>Not an admin</h1><p>You're signed in as <b>{mask}</b>.</p>
      <p>{admins.length === 0 ? "ADMIN_EMAIL is not set for this deployment. Add it in Vercel and redeploy." : sameName ? "ADMIN_EMAIL has an address with the same name but a different email provider. Sign in with that email, or add this one to ADMIN_EMAIL." : "This email isn't in ADMIN_EMAIL. Sign in with the admin email, or add this one (comma separated) and redeploy."}</p>
      <p className="meta"><a href="/profile">Back to Kave</a></p></main>;
  }

  const [members, accounts, milestone, activity] = await Promise.all([
    memberCount(client),
    accountCount(client),
    communityStats(client),
    activeUsers(client).catch(() => null),
  ]);
  const demo = Number((await db.select({ c: sql`count(*)` }).from(profiles).where(eq(profiles.isDemo, true)))[0]?.c || 0);
  let recent = { signups: 0, completed: 0, activated: 0, messages: 0 };
  try {
    const [r] = await client`select
      (select count(*) from real_account where "createdAt" >= now() - interval '7 days')::int as signups,
      (select count(*) from complete_member where "completedAt" >= now() - interval '7 days')::int as completed,
      (select count(*) from member_activity where last_active >= now() - interval '7 days' and (first_ask is not null or first_match is not null))::int as activated,
      (select count(*) from community_message where created_at >= now() - interval '7 days')::int as messages`;
    recent = { signups: safeNumber(r.signups), completed: safeNumber(r.completed), activated: safeNumber(r.activated), messages: safeNumber(r.messages) };
  } catch {
    // The overview remains usable if an optional reporting view or the in-app messaging migration is unavailable.
    try {
      const [r] = await client`select
        (select count(*) from real_account where "createdAt" >= now() - interval '7 days')::int as signups,
        (select count(*) from complete_member where "completedAt" >= now() - interval '7 days')::int as completed,
        (select count(*) from member_activity where last_active >= now() - interval '7 days' and (first_ask is not null or first_match is not null))::int as activated`;
      recent = { ...recent, signups: safeNumber(r.signups), completed: safeNumber(r.completed), activated: safeNumber(r.activated) };
    } catch {}
  }
  const pct = milestone.target > 0 ? Math.min(100, Math.round((members / milestone.target) * 100)) : 0;
  const wau = safeNumber(activity?.wau), mau = safeNumber(activity?.mau);
  return (
    <main className="wide admin-home">
      <AdminNav />
      <header className="admin-heading">
        <div><p className="eyebrow">KAVE OPERATIONS</p><h1 className="title">Community overview</h1><p className="lead">The health of the community, and what needs attention next.</p></div>
        <a className="btn primary" href="/admin/analytics">Full analytics <span aria-hidden="true">↗</span></a>
      </header>
      <section aria-label="Community metrics" className="admin-metrics">
        <Metric label="Completed members" value={members.toLocaleString("en-IL")} detail={`of ${accounts.toLocaleString("en-IL")} registered accounts`} />
        <Metric label="Weekly active" value={activity ? wau.toLocaleString("en-IL") : "—"} detail={activity ? `Monthly active: ${mau.toLocaleString("en-IL")}` : "Activity data unavailable"} />
        <Metric label="New sign-ups · 7 days" value={recent.signups.toLocaleString("en-IL")} detail="Real accounts, excluding demos and duplicates" />
        <Metric label="Profiles completed · 7 days" value={recent.completed.toLocaleString("en-IL")} detail="Members who finished the required basics" />
      </section>
      <section className="admin-milestone card">
        <div className="admin-milestone-top"><div><p className="eyebrow">NEXT COMMUNITY MILESTONE</p><h2>{members.toLocaleString("en-IL")} <span>/ {milestone.target.toLocaleString("en-IL")}</span></h2></div><strong>{pct}%</strong></div>
        <div className="bar"><div style={{ width: pct + "%" }} /></div>
        <p className="meta">{milestone.remaining.toLocaleString("en-IL")} more completed {milestone.remaining === 1 ? "profile" : "profiles"} to reach the next milestone.</p>
      </section>
      <section className="admin-section">
        <div className="section-h"><h2>What needs attention</h2><small>Last 7 days</small></div>
        <div className="admin-actions-grid">
          <a className="admin-action" href="/admin/growth"><span className="admin-action-icon">↗</span><span><b>Onboarding and growth</b><small>{Math.max(0, accounts - members).toLocaleString("en-IL")} accounts haven't completed the basics. Review drop-off and follow up personally.</small></span><span aria-hidden="true">→</span></a>
          <a className="admin-action" href="/admin/broadcasts"><span className="admin-action-icon">✉</span><span><b>Community messages</b><small>Send a useful in-app update without an email blast. {recent.messages} messages sent this week.</small></span><span aria-hidden="true">→</span></a>
          <a className="admin-action" href="/admin/new-members"><span className="admin-action-icon">＋</span><span><b>New members</b><small>Live registrations, daily signup digest, completion status and referral attribution.</small></span><span aria-hidden="true">→</span></a>
          <a className="admin-action" href="/admin/people"><span className="admin-action-icon">◎</span><span><b>Member directory</b><small>Review profiles, spot gaps, and understand who's joining the community.</small></span><span aria-hidden="true">→</span></a>
          <a className="admin-action" href="/admin/stories"><span className="admin-action-icon">✳</span><span><b>Coffee stories</b><small>Review member stories and spotlights that can help Kave grow.</small></span><span aria-hidden="true">→</span></a>
        </div>
      </section>
      <AdminAssistant />
      <section className="admin-section">
        <div className="section-h"><h2>Activation</h2><small>Last 7 days</small></div>
        <div className="admin-metrics admin-metrics-compact">
          <Metric label="Members activated" value={recent.activated.toLocaleString("en-IL")} detail="Completed members who asked for a coffee or received a match" />
          <Metric label="Demo profiles" value={demo.toLocaleString("en-IL")} detail="Excluded from member and growth totals" />
        </div>
      </section>
      <p className="admin-footnote">Definitions: a completed member has a photo, city, headline and 18+ confirmation. Weekly/monthly active uses recorded member activity. Demo, test and duplicate accounts are excluded from the core member totals.</p>
    </main>
  );
}
