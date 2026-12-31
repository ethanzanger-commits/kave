import { isAdmin } from "@/lib/isAdmin";
import AdminNav from "../AdminNav";
import { auth } from "@/auth";
import { client } from "@/db";
import { redirect } from "next/navigation";
import { retention } from "@/lib/growth";
import { posthogOn } from "@/lib/posthog";
import { memberCount, accountCount } from "@/lib/members";
import { sharingReport } from "@/lib/growthLoop";
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
export default async function Analytics() {
  const s = await auth();
  if (!s || !isAdmin(s.user.email)) redirect("/");
  let f, weeks = [], active = [], ev = [], ttm = null, ret = null, err = "", rep = null, repErr = "";
  try {
    [[f], weeks, active, ev, [ttm], ret] = await Promise.all([
      client`select
        (select count(*) from real_account) as signed_up,
        (select count(*) from complete_member) as profiled,
        (select count(distinct "fromId") from swipe where yes and "fromId" in (select id from real_account)) as asked,
        (select count(*) from (select a u from match union select b from match) x where u in (select id from real_account)) as matched,
        (select count(*) from (select a u from match where "whenText" is not null and coalesce(status, 'confirmed') = 'confirmed' union select b from match where "whenText" is not null and coalesce(status, 'confirmed') = 'confirmed') x where u in (select id from real_account)) as booked,
        (select count(*) from (select a u from match where met union select b from match where met) x where u in (select id from real_account)) as met,
        (select count(*) from complete_member c join real_account r on r.id = c."referredBy") as referred`,
      client`select to_char(date_trunc('week', "createdAt"), 'DD Mon') as wk, count(*) as c from real_account where "createdAt" > now() - interval '8 weeks' group by date_trunc('week', "createdAt") order by date_trunc('week', "createdAt")`,
      client`select to_char(date_trunc('week', at), 'DD Mon') as wk, count(distinct "userId") as c from event where at > now() - interval '8 weeks' and name <> 'ref_visit' group by date_trunc('week', at) order by date_trunc('week', at)`,
      client`select name, count(*) as c, count(distinct "userId") as u from event where at > now() - interval '30 days' group by name order by c desc`,
      client`select round(avg(extract(epoch from (m.at - u."createdAt")) / 86400)::numeric, 1) as days from (select u2, min(at) as at from (select a as u2, at from match union all select b, at from match) y group by u2) m join real_account u on u.id = m.u2`,
      retention(client).catch(() => null),
    ]);
  } catch { err = "Analytics views are missing. Run migrations/kave9-growth2.sql in Neon, then reload."; }
  if (f) { f = { ...f, signed_up: await accountCount(client).catch(() => f.signed_up), profiled: await memberCount(client).catch(() => f.profiled) }; }
  try { rep = await sharingReport(client); } catch { repErr = "Run migrations/kave9-growth2.sql in Neon to turn on share, referral and story reporting."; }
  const n = (k) => Number(f?.[k] || 0);
  const steps = f ? [["Signed up", n("signed_up")], ["Profile done", n("profiled")], ["Asked for a coffee", n("asked")], ["Matched", n("matched")], ["Coffee booked", n("booked")], ["Coffee happened", n("met")]] : [];
  const max = Math.max(1, ...weeks.map((w) => Number(w.c)), ...active.map((w) => Number(w.c)));
  return (
    <main>
      <AdminNav />
      <h1>Analytics</h1>
      <p><a className="btn" href="/api/admin/export?report=analytics">Download Excel workbook ↓</a></p>
      {err && <p className="why">{err}</p>}
      {f && <>
        <div className="card"><h2>Funnel (real users)</h2>
          {steps.map(([label, v], i) => (
            <div key={label}><p style={{ margin: ".6rem 0 0" }}><b>{label}</b>: {v} <small>({pct(v, steps[0][1])}% of sign-ups{i > 0 ? `, ${pct(v, steps[i - 1][1])}% of previous step` : ""})</small></p>
              <div className="bar"><div style={{ width: pct(v, steps[0][1]) + "%" }} /></div></div>))}
        </div>
        <p className="hint">Sign-ups are real accounts (no demo, test or duplicate emails). Profile done means a member: photo, city, headline and 18+. Same definition as every member count in the app.</p>
        <div className="card"><h2>Sharing and referrals</h2>
          {repErr && <p className="why">{repErr}</p>}
          {rep && <>
            <p><b>Share attempts:</b> {rep.tot.attempts} <small>(share action tapped; delivery is not verified)</small></p>
            <p><b>LinkedIn posts:</b> {rep.tot.linkedin_posts_reported} <small>self-reported by members; {rep.rows.find((r) => r.channel === "linkedin")?.linkedin_posts_with_link || 0} include a post link. LinkedIn publication is not independently verified.</small></p>
            <p><b>Referral visits:</b> {rep.tot.visits} <small>(recorded requests, not unique visitors)</small></p>
            <p><b>Referred registrations:</b> {rep.tot.registrations} · <b>Completed profiles:</b> {rep.tot.completed_profiles}</p>
            <div style={{ overflowX: "auto" }}><table><thead><tr><th>Channel</th><th>Share attempts</th><th>LinkedIn posts (self-reported)</th><th>Referral visits</th><th>Registrations</th><th>Completed profiles</th><th>First coffee</th><th>Coffee had</th></tr></thead>
              <tbody>{rep.rows.map((r) => <tr key={r.channel}><td>{r.channel}</td><td>{r.attempts}</td><td>{r.linkedin_posts_reported}</td><td>{r.visits}</td><td>{r.registrations}</td><td>{r.completed_profiles}</td><td>{r.first_coffee}</td><td>{r.completed_coffee}</td></tr>)}</tbody></table></div>
            <small>Registration and completion totals are separate. Channel comes from referral-link attribution; missing channel appears as unknown. First coffee means a confirmed booking; coffee had means both agreed it happened.</small>
            <h2 style={{ marginTop: "1rem" }}>Shares by moment</h2>
            {rep.byMoment.length === 0 ? <p>No shares yet.</p> : rep.byMoment.map((m) => <p key={m.moment} style={{ margin: ".2rem 0" }}><b>{m.moment}</b>: {m.attempts} share attempts, {m.linkedin_posts_reported} self-reported LinkedIn posts</p>)}
            <h2 style={{ marginTop: "1rem" }}>Coffees by acquisition source</h2>
            <div style={{ overflowX: "auto" }}><table><thead><tr><th>Source</th><th>Members</th><th>First coffee</th><th>Coffee had</th></tr></thead>
              <tbody>{rep.bySource.map((r) => <tr key={r.source}><td>{r.source}</td><td>{r.members}</td><td>{r.first_coffee}</td><td>{r.completed_coffee}</td></tr>)}</tbody></table></div>
            <h2 style={{ marginTop: "1rem" }}>Stories and spotlights</h2>
            <p>{rep.stories.total} submitted · {rep.stories.pending} waiting for review · {rep.stories.approved} approved · {rep.stories.published} published on LinkedIn · {rep.stories.spotlights} spotlights. <a href="/admin/stories">Review stories</a></p>
          </>}
        </div>
        <div className="card"><h2>Retention</h2>
          {ret ? <><p>7-day: {ret.eligible7 ? `${pct(ret.retained7, ret.eligible7)}% (${ret.retained7} of ${ret.eligible7} members with a complete profile for 7+ days)` : "not enough data yet"}</p>
            <p>30-day: {ret.eligible30 ? `${pct(ret.retained30, ret.eligible30)}% (${ret.retained30} of ${ret.eligible30} members with a complete profile for 30+ days)` : "not enough data yet"}</p>
            <small>Retained means active again at or after day 7 or 30 after finishing the profile.</small></> : <p>Needs the growth SQL (kave8-growth.sql) in Neon.</p>}</div>
        <div className="card"><h2>Product analytics (PostHog)</h2>
          <p>{posthogOn() ? "PostHog key detected. Events are forwarded on a best-effort basis. Confirm they arrive in your PostHog project before relying on them." : "Not connected. Events are stored in Kave's own database only. Set NEXT_PUBLIC_POSTHOG_KEY (and NEXT_PUBLIC_POSTHOG_HOST if your project is not in the US region) in Vercel to forward them."}</p></div>
        <div className="card"><h2>Growth</h2>
          <p>Friends referred: {n("referred")} ({n("profiled") ? (n("referred") / n("profiled")).toFixed(2) : "0"} per finished profile)</p>
          <p>Average days from sign-up to first match: {ttm?.days ?? "no data yet"}</p></div>
        <div className="card"><h2>New sign-ups per week</h2>
          {weeks.length === 0 && <p>No data yet.</p>}
          {weeks.map((w) => <div key={w.wk}><p style={{ margin: ".4rem 0 0" }}>{w.wk}: {w.c}</p><div className="bar"><div style={{ width: pct(Number(w.c), max) + "%" }} /></div></div>)}</div>
        <div className="card"><h2>Active members per week</h2>
          {active.length === 0 && <p>No data yet. It fills in as people use kave.</p>}
          {active.map((w) => <div key={w.wk}><p style={{ margin: ".4rem 0 0" }}>{w.wk}: {w.c}</p><div className="bar"><div style={{ width: pct(Number(w.c), max) + "%" }} /></div></div>)}</div>
        <div className="card"><h2>Actions, last 30 days</h2>
          {ev.length === 0 && <p>No events yet.</p>}
          {ev.map((e) => <p key={e.name} style={{ margin: ".2rem 0" }}><b>{e.name}</b>: {e.c} by {e.u} {Number(e.u) === 1 ? "person" : "people"}</p>)}</div>
      </>}
    </main>
  );
}
