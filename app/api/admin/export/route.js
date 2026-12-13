import { NextResponse } from "next/server";
import JSZip from "jszip";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/isAdmin";
import { client } from "@/db";
import { weekly, channels, clicksBySource, referrers, retention } from "@/lib/growth";
import { sharingReport } from "@/lib/growthLoop";

const xml = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const col = (n) => { let s = ""; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
function sheetXml(rows) {
  const body = rows.map((row, ri) => {
    const cells = row.map((value, ci) => {
      const ref = col(ci) + (ri + 1);
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
      if (typeof value === "boolean") return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
    }).join("");
    return `<row r="${ri + 1}">${cells}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}
async function workbook(sheets) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`);
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.rows)));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
const tab = (name, headers, rows) => ({ name, rows: [headers, ...rows] });
const pct = (a, b) => b ? Math.round((Number(a) / Number(b)) * 100) : 0;

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.email || !isAdmin(session.user.email)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const report = new URL(request.url).searchParams.get("report") || "analytics";
    const sheets = [];
    if (report === "analytics") {
      const [[f], weeks, active, events, [avg], ret, sharing] = await Promise.all([
        client`select
          (select count(*) from real_account)::int as signed_up,
          (select count(*) from complete_member)::int as profiled,
          (select count(distinct "fromId") from swipe where yes and "fromId" in (select id from real_account))::int as asked,
          (select count(*) from (select a u from match union select b from match) x where u in (select id from real_account))::int as matched,
          (select count(*) from (select a u from match where "whenText" is not null and coalesce(status, 'confirmed') = 'confirmed' union select b from match where "whenText" is not null and coalesce(status, 'confirmed') = 'confirmed') x where u in (select id from real_account))::int as booked,
          (select count(*) from (select a u from match where met union select b from match where met) x where u in (select id from real_account))::int as met`,
        client`select to_char(date_trunc('week', "createdAt"), 'DD Mon') as week, count(*)::int as signups from real_account where "createdAt" > now() - interval '8 weeks' group by date_trunc('week', "createdAt") order by date_trunc('week', "createdAt")`,
        client`select to_char(date_trunc('week', at), 'DD Mon') as week, count(distinct "userId")::int as active_members from event where at > now() - interval '8 weeks' and name <> 'ref_visit' group by date_trunc('week', at) order by date_trunc('week', at)`,
        client`select name as event, count(*)::int as occurrences, count(distinct "userId")::int as members from event where at > now() - interval '30 days' group by name order by occurrences desc`,
        client`select round(avg(extract(epoch from (m.at - u."createdAt")) / 86400)::numeric, 1) as average_days_to_first_match from (select u2, min(at) as at from (select a as u2, at from match union all select b, at from match) y group by u2) m join real_account u on u.id = m.u2`,
        retention(client).catch(() => null),
        sharingReport(client).catch(() => null),
      ]);
      sheets.push(tab("Funnel", ["Stage", "Members", "% of sign-ups"], [["Signed up", Number(f.signed_up), 100], ["Profile completed", Number(f.profiled), pct(f.profiled, f.signed_up)], ["Asked for coffee", Number(f.asked), pct(f.asked, f.signed_up)], ["Matched", Number(f.matched), pct(f.matched, f.signed_up)], ["Coffee booked", Number(f.booked), pct(f.booked, f.signed_up)], ["Coffee happened", Number(f.met), pct(f.met, f.signed_up)]]));
      sheets.push(tab("Weekly signups", ["Week", "Sign-ups"], weeks.map(r => [r.week, Number(r.signups)])));
      sheets.push(tab("Weekly active", ["Week", "Active members"], active.map(r => [r.week, Number(r.active_members)])));
      sheets.push(tab("Product events", ["Event", "Occurrences", "Members"], events.map(r => [r.event, Number(r.occurrences), Number(r.members)])));
      if (sharing) {
        sheets.push(tab("Referral channels", ["Channel", "Share attempts", "LinkedIn posts reported", "Referral visits", "Registrations", "Completed profiles", "First coffee", "Coffee completed"], sharing.rows.map(r => [r.channel, r.attempts, r.linkedin_posts_reported, r.visits, r.registrations, r.completed_profiles, r.first_coffee, r.completed_coffee])));
        sheets.push(tab("Coffee by source", ["Source", "Members", "First coffee", "Coffee completed"], sharing.bySource.map(r => [r.source, r.members, r.first_coffee, r.completed_coffee])));
        sheets.push(tab("Share moments", ["Moment", "Share attempts", "LinkedIn posts reported"], sharing.byMoment.map(r => [r.moment, r.attempts, r.linkedin_posts_reported])));
      }
      sheets.push(tab("Retention", ["Metric", "Retained", "Eligible", "Rate %"], [["7-day", Number(ret?.retained7 || 0), Number(ret?.eligible7 || 0), pct(ret?.retained7, ret?.eligible7)], ["30-day", Number(ret?.retained30 || 0), Number(ret?.eligible30 || 0), pct(ret?.retained30, ret?.eligible30)]]));
      sheets.push(tab("Summary", ["Metric", "Value"], [["Average days to first match", avg?.average_days_to_first_match ?? "No data"], ["Exported at (UTC)", new Date().toISOString()]]));
    } else if (report === "weekly") {
      const [w, ch, clicks, refs] = await Promise.all([weekly(client), channels(client), clicksBySource(client), referrers(client)]);
      const click = Object.fromEntries(clicks.map(c => [c.source, Number(c.clicks)]));
      sheets.push(tab("Weekly performance", ["Week", "Sign-ups", "Completed", "Activated", "Coffee requests", "Matches", "Confirmed coffees", "Cohort completed %", "Cohort activated %", "Cohort confirmed %"], w.map(r => [r.label, Number(r.regs), Number(r.completed), Number(r.activated), Number(r.asks), Number(r.accepted), Number(r.confirmed), pct(r.cohort_completed, r.regs), pct(r.cohort_activated, r.regs), pct(r.cohort_confirmed, r.regs)])));
      sheets.push(tab("Acquisition channels", ["Source", "Recorded visits", "Registrations", "Completed", "Activated", "Confirmed coffees"], ch.map(r => [r.source, click[r.source] ?? 0, Number(r.registered), Number(r.completed), Number(r.activated), Number(r.confirmed)])));
      sheets.push(tab("Top referrers", ["Member", "Referral visits", "Registrations", "Completed profiles", "Activated"], refs.map(r => [r.name || r.email, Number(r.clicks), Number(r.registered), Number(r.completed), Number(r.activated)])));
    } else if (report === "growth") {
      const [ch, refs, incomplete, [counts]] = await Promise.all([
        channels(client), referrers(client),
        client`select count(*)::int as accounts, count(*) filter (where image is not null)::int as with_photo from real_account`,
        client`select count(*)::int as registrations, (select count(*) from complete_member)::int as completed from real_account`,
      ]);
      const missing = await client`select count(*) filter (where u.image is null)::int as no_photo, count(*) filter (where p.city is null or trim(p.city) = '')::int as no_city, count(*) filter (where p.headline is null or trim(p.headline) = '')::int as no_headline, count(*) filter (where p."ageOk" is distinct from true)::int as no_age_confirmation from real_account u left join profile p on p."userId" = u.id`;
      sheets.push(tab("Onboarding", ["Metric", "Members"], [["Registered accounts", Number(counts.registrations)], ["Completed profiles", Number(counts.completed)], ["Not completed", Math.max(0, Number(counts.registrations) - Number(counts.completed))], ["Accounts with photo", Number(incomplete.with_photo)], ["Missing photo", Number(missing[0].no_photo)], ["Missing city", Number(missing[0].no_city)], ["Missing headline", Number(missing[0].no_headline)], ["Missing age confirmation", Number(missing[0].no_age_confirmation)]]));
      sheets.push(tab("Acquisition channels", ["Source", "Registrations", "Completed", "Activated", "Confirmed"], ch.map(r => [r.source, Number(r.registered), Number(r.completed), Number(r.activated), Number(r.confirmed)])));
      sheets.push(tab("Top referrers", ["Member", "Referral visits", "Registrations", "Completed profiles", "Activated"], refs.map(r => [r.name || r.email, Number(r.clicks), Number(r.registered), Number(r.completed), Number(r.activated)])));
    } else {
      return NextResponse.json({ error: "Unknown report" }, { status: 400 });
    }
    const file = await workbook(sheets);
    return new NextResponse(file, { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="kave-${report}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "private, no-store",
    }});
  } catch (error) {
    if (error?.message === "Admin only" || error?.digest?.startsWith?.("NEXT_REDIRECT")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("Admin Excel export failed", error);
    return NextResponse.json({ error: "Could not generate this export. Please try again." }, { status: 500 });
  }
}
