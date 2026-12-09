// Sharing and referral reporting. Every number comes from real rows in share, referral_visit, story, user and the complete_member / member_activity views.
// "Initiated" means a member tapped a share action. "Published" means a member confirmed their LinkedIn post went live (we can't see LinkedIn, so it is self-reported, with the post link when they paste it).
export async function sharingReport(q) {
  const byChannel = await q`select s.channel, count(*)::int as attempts,
      (count(*) filter (where s.channel = 'linkedin' and s.status = 'published'))::int as linkedin_posts_reported,
      (count(*) filter (where s.channel = 'linkedin' and s.status = 'published' and s."postUrl" is not null))::int as linkedin_posts_with_link
    from share s join real_account a on a.id = s."userId"
    group by s.channel order by attempts desc`;
  const byMoment = await q`select s.moment, count(*)::int as attempts,
      (count(*) filter (where s.channel = 'linkedin' and s.status = 'published'))::int as linkedin_posts_reported
    from share s join real_account a on a.id = s."userId"
    group by s.moment order by attempts desc`;
  const visits = await q`select coalesce(case when v.channel in ('linkedin','whatsapp','copy','native','card') then v.channel end, 'unknown') as channel, count(*)::int as visits
    from referral_visit v join real_account r on r.id = v.referrer group by 1`;
  const signups = await q`select coalesce(case when u."referralChannel" in ('linkedin','whatsapp','copy','native','card') then u."referralChannel" end, 'unknown') as channel, count(*)::int as registrations, count(c.id)::int as completed_profiles,
      (count(a.id) filter (where a.confirmed > 0))::int as first_coffee, (count(a.id) filter (where a.met_count > 0))::int as completed_coffee
    from real_account ra join real_account r on r.id = ra."referredBy"
      join "user" u on u.id = ra.id
      left join complete_member c on c.id = u.id left join member_activity a on a.id = u.id
    group by 1`;
  const bySource = await q`select coalesce(u.source, 'unknown') as source, count(*)::int as members,
      (count(a.id) filter (where a.confirmed > 0))::int as first_coffee, (count(a.id) filter (where a.met_count > 0))::int as completed_coffee
    from complete_member u left join member_activity a on a.id = u.id group by 1 order by members desc`;
  const stories = (await q`select (count(*) filter (where status = 'pending'))::int as pending, (count(*) filter (where status in ('approved', 'published')))::int as approved,
      (count(*) filter (where status = 'published'))::int as published, (count(*) filter (where spotlight))::int as spotlights, count(*)::int as total from story`)[0];
  const channels = [...new Set([...byChannel.map((r) => r.channel), ...visits.map((r) => r.channel), ...signups.map((r) => r.channel)])];
  const rows = channels.map((ch) => {
    const s = byChannel.find((r) => r.channel === ch) || {}, v = visits.find((r) => r.channel === ch) || {}, g = signups.find((r) => r.channel === ch) || {};
    return {
      channel: ch,
      attempts: s.attempts || 0,
      linkedin_posts_reported: s.linkedin_posts_reported || 0,
      linkedin_posts_with_link: s.linkedin_posts_with_link || 0,
      visits: v.visits || 0,
      registrations: g.registrations || 0,
      completed_profiles: g.completed_profiles || 0,
      first_coffee: g.first_coffee || 0,
      completed_coffee: g.completed_coffee || 0,
    };
  }).sort((a, b) => b.attempts + b.visits - (a.attempts + a.visits));
  const tot = rows.reduce((t, r) => ({
    attempts: t.attempts + r.attempts,
    linkedin_posts_reported: t.linkedin_posts_reported + r.linkedin_posts_reported,
    visits: t.visits + r.visits,
    registrations: t.registrations + r.registrations,
    completed_profiles: t.completed_profiles + r.completed_profiles,
  }), { attempts: 0, linkedin_posts_reported: 0, visits: 0, registrations: 0, completed_profiles: 0 });
  return { rows, byMoment, bySource, stories, tot };
}
