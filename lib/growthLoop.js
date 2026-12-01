// Sharing and referral reporting. Every number comes from real rows in share, referral_visit, story, user and the complete_member / member_activity views.
// "Initiated" means a member tapped a share action. "Published" means a member confirmed their LinkedIn post went live (we can't see LinkedIn, so it is self-reported, with the post link when they paste it).
export async function sharingReport(q) {
  const byChannel = await q`select channel, count(*)::int as initiated, (count(*) filter (where status = 'published'))::int as published, (count(*) filter (where "postUrl" is not null))::int as with_link from share group by channel order by initiated desc`;
  const byMoment = await q`select moment, count(*)::int as initiated, (count(*) filter (where status = 'published'))::int as published from share group by moment order by initiated desc`;
  const visits = await q`select coalesce(channel, 'unknown') as channel, count(*)::int as visits from referral_visit group by 1`;
  const signups = await q`select coalesce(u."referralChannel", 'unknown') as channel, count(*)::int as signups, count(c.id)::int as completed,
      (count(a.id) filter (where a.confirmed > 0))::int as first_coffee, (count(a.id) filter (where a.met_count > 0))::int as completed_coffee
    from "user" u left join complete_member c on c.id = u.id left join member_activity a on a.id = u.id
    where u."referredBy" is not null and u.id not like 'demo-%' group by 1`;
  const bySource = await q`select coalesce(u.source, 'unknown') as source, count(*)::int as members,
      (count(a.id) filter (where a.confirmed > 0))::int as first_coffee, (count(a.id) filter (where a.met_count > 0))::int as completed_coffee
    from complete_member u left join member_activity a on a.id = u.id group by 1 order by members desc`;
  const stories = (await q`select (count(*) filter (where status = 'pending'))::int as pending, (count(*) filter (where status in ('approved', 'published')))::int as approved,
      (count(*) filter (where status = 'published'))::int as published, (count(*) filter (where spotlight))::int as spotlights, count(*)::int as total from story`)[0];
  const channels = [...new Set([...byChannel.map((r) => r.channel), ...visits.map((r) => r.channel), ...signups.map((r) => r.channel)])];
  const rows = channels.map((ch) => {
    const s = byChannel.find((r) => r.channel === ch) || {}, v = visits.find((r) => r.channel === ch) || {}, g = signups.find((r) => r.channel === ch) || {};
    return { channel: ch, initiated: s.initiated || 0, published: s.published || 0, with_link: s.with_link || 0, visits: v.visits || 0, signups: g.signups || 0, completed: g.completed || 0, first_coffee: g.first_coffee || 0, completed_coffee: g.completed_coffee || 0 };
  }).sort((a, b) => b.initiated + b.visits - (a.initiated + a.visits));
  const tot = rows.reduce((t, r) => ({ initiated: t.initiated + r.initiated, published: t.published + r.published, visits: t.visits + r.visits, signups: t.signups + r.signups, completed: t.completed + r.completed }), { initiated: 0, published: 0, visits: 0, signups: 0, completed: 0 });
  return { rows, byMoment, bySource, stories, tot };
}
