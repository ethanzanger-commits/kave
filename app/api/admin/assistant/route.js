import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/isAdmin";
import { client } from "@/db";
import { activeUsers, retention } from "@/lib/growth";
import { memberCount, accountCount } from "@/lib/members";
import { communityStats } from "@/lib/community";
import { sharingReport } from "@/lib/growthLoop";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const session = await auth();
  if (!session?.user?.email || !isAdmin(session.user.email)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const question = String(body?.question || "").trim().slice(0, 500);
    if (!question) return NextResponse.json({ error: "Ask a question first." }, { status: 400 });
    const q = question.toLowerCase();
    const [members, accounts, milestone, activity] = await Promise.all([
      memberCount(client), accountCount(client), communityStats(client), activeUsers(client).catch(() => null),
    ]);
    const [recent] = await client`select
      (select count(*) from real_account where "createdAt" >= now() - interval '7 days')::int as signups,
      (select count(*) from complete_member where "completedAt" >= now() - interval '7 days')::int as completed,
      (select count(*) from member_activity where last_active >= now() - interval '7 days' and (first_ask is not null or first_match is not null))::int as activated,
      (select count(*) from real_account u left join profile p on p."userId"=u.id where p."ageOk" is distinct from true and coalesce(p."isDemo",false)=false)::int as incomplete`;
    const pct = (a,b) => b ? Math.round(a/b*100) : 0;
    let answer, source;
    if (/referr|channel|linkedin|acqui|source/.test(q)) {
      const report = await sharingReport(client);
      const ranked = [...report.rows].sort((a,b) => b.completed_profiles-a.completed_profiles);
      answer = "Referral and acquisition snapshot:\n" + (ranked.length ? ranked.map(r => `• ${r.channel}: ${r.registrations} registrations, ${r.completed_profiles} completed profiles, ${r.first_coffee} first coffees.`).join("\n") : "No attributed referral data yet.") + "\n\nNote: share taps and referral visits are not proof of a published post or unique visitors.";
      source = "share, referral_visit, real_account, complete_member and member_activity";
    } else if (/retent|return|come back|churn|active again/.test(q)) {
      const r = await retention(client);
      answer = `Retention: 7-day ${r.eligible7 ? pct(r.retained7,r.eligible7)+"% ("+r.retained7+" of "+r.eligible7+")" : "not enough eligible data"}; 30-day ${r.eligible30 ? pct(r.retained30,r.eligible30)+"% ("+r.retained30+" of "+r.eligible30+")" : "not enough eligible data"}.\n\nRetention is measured from profile completion, using recorded activity at or after day 7 or day 30.`;
      source = "complete_member and member_activity retention query";
    } else if (/incomplete|onboard|finish|drop.?off|profile/.test(q)) {
      answer = `Onboarding: ${members} completed profiles from ${accounts} real accounts (${pct(members,accounts)}% completion). ${Math.max(0,accounts-members)} accounts have not completed the profile. ${recent.completed} profiles were completed in the last 7 days.\n\nSuggestion: review the incomplete-member list and prioritize people who registered recently; use a personal in-app note where a follow-up is appropriate.`;
      source = "real_account, complete_member and profile";
    } else if (/coffee|match|request|meeting|activation/.test(q)) {
      const [f] = await client`select
        (select count(distinct "fromId") from swipe where yes and "fromId" in (select id from real_account))::int as askers,
        (select count(*) from (select a u from match union select b from match) x where u in (select id from real_account))::int as matched_member_sides,
        (select count(*) from match where met)::int as coffees_had`;
      answer = `Coffee funnel: ${f.askers} members have sent a positive coffee request; ${f.matched_member_sides} member-match sides are recorded; ${f.coffees_had} match records are marked as met. ${recent.activated} members were activated in the last 7 days.\n\nThese counts use different units (people, member-match sides, and match records), so don't compare them as a strict conversion funnel.`;
      source = "swipe, match and member_activity";
    } else if (/recommend|suggest|what should|priorit|improv|next step|grow|250|milestone/.test(q)) {
      const remaining = Math.max(0, Number(milestone.target)-members);
      const completion = pct(members,accounts);
      const actions = [];
      if (accounts > members) actions.push(`Work the ${accounts-members} incomplete profiles first: make the next step obvious and send relevant one-to-one in-app follow-ups.`);
      if (recent.activated < recent.completed) actions.push("Improve the first coffee moment: prompt newly completed members to review their recommendations and make one clear request.");
      if (activity && activity.wau < members * 0.25) actions.push("Reactivation deserves attention: weekly active members are below 25% of completed profiles. Test a useful, targeted community update rather than a broad blast.");
      actions.push(`The next milestone is ${milestone.target}; ${remaining} more completed profiles are needed. Track completed profiles and first coffees together, not sign-ups alone.`);
      answer = `My suggested priorities based on current metrics:\n${actions.map((a,i)=>`${i+1}. ${a}`).join("\n")}\n\nCurrent snapshot: ${members}/${milestone.target} completed profiles; ${completion}% of real accounts are complete; ${recent.signups} sign-ups and ${recent.completed} completions in the last 7 days.`;
      source = "communityStats, real_account, complete_member, member_activity";
    } else {
      answer = `Here’s the current snapshot: ${members} completed members out of ${accounts} real accounts; ${activity?.wau ?? "—"} weekly active and ${activity?.mau ?? "—"} monthly active; ${recent.signups} sign-ups, ${recent.completed} completed profiles and ${recent.activated} activated members in the last 7 days.\n\nI can currently answer questions about onboarding, growth priorities, referrals/acquisition, retention, coffee requests, matches and activation. I use fixed, verified reporting queries—not a paid AI service—so I won't invent answers outside those areas.`;
      source = "real_account, complete_member, member_activity and communityStats";
    }
    return NextResponse.json({ answer, source, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Admin assistant query failed", error);
    return NextResponse.json({ error: "I couldn't retrieve that report just now. Try a more specific question." }, { status: 500 });
  }
}
