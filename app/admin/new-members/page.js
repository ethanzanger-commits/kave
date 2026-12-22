import { requireAdmin } from "@/lib/admin";
import { client } from "@/db";
import AdminNav from "../AdminNav";
const count = (v) => Number(v || 0);
const dateLabel = (v) => new Intl.DateTimeFormat("en-IL", { dateStyle: "medium", timeZone: "Asia/Jerusalem" }).format(new Date(v));
export default async function NewMembers() {
  await requireAdmin();
  let rows = [], days = [], totals = { today: 0, week: 0, month: 0, incomplete: 0, referred: 0 }, error = "";
  try {
    const [summary, members, daily] = await Promise.all([
      client`select
        count(*) filter (where u."createdAt" >= date_trunc('day', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem')::int as today,
        count(*) filter (where u."createdAt" >= now() - interval '7 days')::int as week,
        count(*) filter (where u."createdAt" >= now() - interval '30 days')::int as month,
        count(*) filter (where p."completedAt" is null)::int as incomplete,
        count(*) filter (where nullif(u."referredBy", '') is not null)::int as referred
        from "user" u left join profile p on p."userId" = u.id
        where coalesce(p."isDemo", false) = false`,
      client`select u.id, u.name, u.email, u."createdAt", u.source, u."referredBy", u."referralChannel",
        p."completedAt", p.city, p.industry
        from "user" u left join profile p on p."userId" = u.id
        where coalesce(p."isDemo", false) = false
        order by u."createdAt" desc limit 150`,
      client`select to_char((u."createdAt" at time zone 'Asia/Jerusalem')::date, 'Dy, DD Mon') as day,
        count(*)::int as signups,
        count(*) filter (where p."completedAt" is not null)::int as completed
        from "user" u left join profile p on p."userId" = u.id
        where u."createdAt" >= now() - interval '30 days' and coalesce(p."isDemo", false) = false
        group by (u."createdAt" at time zone 'Asia/Jerusalem')::date
        order by (u."createdAt" at time zone 'Asia/Jerusalem')::date desc`,
    ]);
    const s = summary[0] || {};
    totals = { today: count(s.today), week: count(s.week), month: count(s.month), incomplete: count(s.incomplete), referred: count(s.referred) };
    rows = members; days = daily;
  } catch {
    error = "The member report could not load. Check the production schema and try again.";
  }
  return <main className="wide">
    <AdminNav />
    <header className="admin-heading"><div><p className="eyebrow">KAVE GROWTH CENTER</p><h1 className="title">New members</h1><p className="lead">Every real registration, newest first. Updated whenever you open or refresh this page.</p></div><a className="btn" href="/admin/new-members">Refresh ↻</a></header>
    {error && <p className="why" role="alert">{error}</p>}
    <section className="admin-metrics" aria-label="Registration summary">
      <section className="admin-metric"><span>Today</span><strong>{totals.today}</strong><small>New registrations · Israel time</small></section>
      <section className="admin-metric"><span>Last 7 days</span><strong>{totals.week}</strong><small>New registrations</small></section>
      <section className="admin-metric"><span>Last 30 days</span><strong>{totals.month}</strong><small>New registrations</small></section>
      <section className="admin-metric"><span>Incomplete profiles</span><strong>{totals.incomplete}</strong><small>Registered, not yet completed</small></section>
    </section>
    <section className="admin-section"><div className="section-h"><h2>Daily digest</h2><small>Last 30 days · Israel time</small></div>
      <div className="card" style={{ overflowX: "auto" }}><table><thead><tr><th>Day</th><th>Registrations</th><th>Completed profiles</th></tr></thead><tbody>
        {days.map((d) => <tr key={d.day}><td>{d.day}</td><td>{count(d.signups)}</td><td>{count(d.completed)}</td></tr>)}
        {days.length === 0 && <tr><td colSpan="3">No registrations in this period.</td></tr>}
      </tbody></table></div>
    </section>
    <section className="admin-section"><div className="section-h"><h2>Latest registrations</h2><small>Up to 150 · newest first</small></div>
      <div className="card" style={{ overflowX: "auto" }}><table><thead><tr><th>Member</th><th>Joined</th><th>Profile</th><th>City</th><th>Industry</th><th>Source</th><th>Referral</th></tr></thead><tbody>
        {rows.map((u) => <tr key={u.id}><td><b>{u.name || "No name"}</b><br/><small>{u.email || "No email"}</small></td><td>{dateLabel(u.createdAt)}</td><td>{u.completedAt ? "Complete" : "Incomplete"}</td><td>{u.city || "—"}</td><td>{u.industry || "—"}</td><td>{u.source || "Unknown"}</td><td>{u.referredBy ? (u.referralChannel || "Member referral") : "—"}</td></tr>)}
        {rows.length === 0 && <tr><td colSpan="7">No member registrations found.</td></tr>}
      </tbody></table></div>
      <p className="meta">Demo profiles are excluded. Referred registrations: {totals.referred}. Registration and profile completion are counted separately.</p>
    </section>
  </main>;
}
