"use server";
import { isAdmin } from "@/lib/isAdmin";
import { auth, signOut } from "@/auth";
import { db, client } from "@/db";
import { AV_KEYS } from "@/lib/avail";
import { CITIES } from "@/lib/cities";
import { profiles, accounts, users, swipes, matches, blocks, thanks, events, messages, intros } from "@/schema";
import { cookies } from "next/headers";
import { fmt } from "@/lib/fmt";
import { short } from "@/lib/leaders";
import { track } from "@/lib/track";
import { sendMail } from "@/lib/mail";
import { sendTemplate } from "@/lib/emails";
import { notify } from "@/lib/push";
import { toggleSaved, joinCircle, savePushSub } from "@/lib/social";
import { validatePhotoDataUrl } from "@/lib/photo";
import { validateCoffeeProposal } from "@/lib/booking";
import { parseIsraelDateTime } from "@/lib/israel-time";
import { gate } from "@/lib/gate";
import { captureReferralAttribution, completeProfileOnce, insertWithUniqueReferralCode, preserveReferralCode, reconcileReferralAttribution } from "@/lib/referral";
import { and, eq, or, inArray, ne, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
const li = (v) => (/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\//i.test(v || "") ? v : null);
const t = (v, n = 200) => (v ? String(v).slice(0, n) : null);
const CONTACT_TOPICS = ["Question", "Something isn't working", "Feedback or idea", "Report a member", "Partnership or press"];
const WHATS_NEW_EVENT = "kave_whats_new_3_0_dec_31";
export async function hasAcknowledgedWhatsNew() {
  const s = await auth();
  if (!s?.user?.id) return true;
  try {
    const [row] = await db.select({ name: events.name }).from(events)
      .where(and(eq(events.userId, s.user.id), eq(events.name, WHATS_NEW_EVENT))).limit(1);
    return Boolean(row);
  } catch (e) {
    console.error("[whats-new] acknowledgement lookup failed", e?.message);
    return false;
  }
}
export async function acknowledgeWhatsNew() {
  const s = await auth();
  if (!s?.user?.id) return { ok: false };
  try {
    const [row] = await db.select({ name: events.name }).from(events)
      .where(and(eq(events.userId, s.user.id), eq(events.name, WHATS_NEW_EVENT))).limit(1);
    if (!row) await db.insert(events).values({ userId: s.user.id, name: WHATS_NEW_EVENT });
    return { ok: true };
  } catch (e) {
    console.error("[whats-new] acknowledgement save failed", e?.message);
    return { ok: false };
  }
}

export async function submitContact(data) {
  const name = t(data?.name, 80)?.trim();
  const email = t(data?.email, 120)?.trim().toLowerCase();
  const topic = CONTACT_TOPICS.includes(data?.topic) ? data.topic : "Question";
  const message = t(data?.message, 2000)?.trim();
  if (data?._gotcha) return { ok: true };
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "") || !message || message.length < 10) {
    return { ok: false, error: "Add your name, a valid email address, and a message of at least 10 characters." };
  }
  const ok = await sendMail("kavechats@gmail.com", "Kave contact: " + topic,
    "New message from the Kave contact form.\n\nName: " + name + "\nEmail: " + email + "\nTopic: " + topic + "\n\n" + message, { replyTo: email });
  return ok ? { ok: true } : { ok: false, error: "We couldn't send the message right now. Please email kavechats@gmail.com directly." };
}

export async function saveProfile(d) {
  const s = await auth(); if (!s) throw new Error("Sign in first");
  if (!d.ageOk) throw new Error("Confirm you are 18 or older");
  const [pu] = await db.select().from(users).where(eq(users.id, s.user.id));
  if (!pu?.image) throw new Error("Add a profile photo");
  if (!/\S+\s+\S+/.test(d.name || "")) throw new Error("Add your first and last name");
  await db.update(users).set({ name: t(d.name, 80) }).where(eq(users.id, s.user.id));
  if (!t(d.headline) || !CITIES.includes(d.city)) throw new Error("Add your city and a headline");
  await track(s.user.id, "profile_saved");
  const v = { about: t(d.about, 600) || null, lookingFor: t(d.lookingFor, 160), workingOn: t(d.workingOn, 200), showOnHome: !!d.showOnHome, canHelp: t(d.canHelp, 160), weekly: d.weekly !== false, availability: (d.availability || []).filter((x) => AV_KEYS.includes(x)), city: CITIES.includes(d.city) ? d.city : null, headline: t(d.headline), company: t(d.company), industry: t(d.industry), neighborhood: CITIES.includes(d.city) ? d.city : null,
    linkedinUrl: li(d.linkedinUrl), skills: (d.skills || []).slice(0, 50), experience: (d.experience || []).slice(0, 30),
    education: (d.education || []).slice(0, 10), workCity: CITIES.includes(d.workCity) ? d.workCity : null, travelAreas: [...new Set((d.travelAreasText || "").split(",").map((x) => x.trim()).filter((x) => CITIES.includes(x)))].slice(0, 8), updatedAt: new Date() };
  const [prev] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id));
  const ck = await cookies(), circle = ck.get("circle")?.value;
  const lookupById = async (referrerId) => {
    const [r] = await client`select u.id from "user" u join profile p on p."userId" = u.id and p."ageOk" = true where u.id = ${referrerId} and u.id <> ${s.user.id}`;
    return r?.id;
  };
  const lookupByCode = async (code) => {
    const [r] = await client`select "userId" from profile where "refCode" = ${code} and "ageOk" = true`;
    return r?.userId;
  };
  const { user: capturedUser } = await captureReferralAttribution({
    userId: s.user.id,
    source: pu.source,
    userReferrerId: pu.referredBy,
    profileReferrerId: prev?.invitedBy,
    storedChannel: pu.referralChannel,
    code: ck.get("ref")?.value,
    channel: ck.get("rch")?.value,
    fallbackSource: circle && /^[a-z0-9-]{1,40}$/.test(circle) ? "circle:" + circle : ck.get("src")?.value || "direct",
    lookupById,
    lookupByCode,
    claim: async (attribution) => {
      const [r] = await client`update "user" set source = ${attribution.source}, "referredBy" = ${attribution.referredBy}, "referralChannel" = ${attribution.referralChannel} where id = ${s.user.id} and source is null returning source, "referredBy", "referralChannel"`;
      return r || null;
    },
    read: async () => {
      const [r] = await client`select source, "referredBy", "referralChannel" from "user" where id = ${s.user.id}`;
      return r || pu;
    },
  });
  const { referredBy: invitedBy } = await reconcileReferralAttribution({
    userId: s.user.id,
    user: capturedUser,
    profileReferrerId: prev?.invitedBy,
    lookupById,
    update: async (current, referredBy, channel) => {
      const [r] = await client`update "user" set "referredBy" = ${referredBy}, "referralChannel" = ${channel}
        where id = ${s.user.id} and "referredBy" is not distinct from ${current.referredBy}
          and "referralChannel" is not distinct from ${current.referralChannel}
        returning source, "referredBy", "referralChannel"`;
      return r || null;
    },
    read: async () => {
      const [r] = await client`select source, "referredBy", "referralChannel" from "user" where id = ${s.user.id}`;
      return r || null;
    },
  });
  const vv = { ...v, invitedBy };
  const persistProfile = (refCode) => db.insert(profiles).values({ userId: s.user.id, ...vv, ageOk: false, completedAt: null, refCode }).onConflictDoUpdate({
    target: profiles.userId,
    set: { ...vv, refCode: preserveReferralCode(profiles.refCode) },
  });
  if (prev?.refCode) await persistProfile(prev.refCode);
  else await insertWithUniqueReferralCode((code) => persistProfile(code));
  if (circle && /^[a-z0-9-]{1,40}$/.test(circle)) await joinCircle(client, circle, s.user.id);
  const first = await completeProfileOnce(
    async () => {
      const [completed] = await db.update(profiles).set({ ageOk: true, completedAt: new Date() })
        .where(and(eq(profiles.userId, s.user.id), eq(profiles.ageOk, false)))
        .returning({ userId: profiles.userId });
      return Boolean(completed);
    },
    async () => {
      await track(s.user.id, "profile_completed");
      if (invitedBy) await track(invitedBy, "referral_completed");
      await sendTemplate(s.user.email, "welcome", { name: s.user.name, base: base() });
    },
  );
  revalidatePath("/profile");
  return { first };
}
export async function disconnectLinkedIn() {
  const s = await auth(); if (!s) return;
  await db.delete(accounts).where(and(eq(accounts.userId, s.user.id), eq(accounts.provider, "linkedin")));
  revalidatePath("/profile");
}

export async function swipe(to, yes) {
  const s = await auth(); if (!s) throw new Error("Sign in first"); const me = s.user.id;
  if (yes) { const [pre] = await db.select().from(swipes).where(and(eq(swipes.from, to), eq(swipes.to, me), eq(swipes.yes, true))); if (!pre && (await gate(me, s.user.email)).locked) throw new Error("Invite friends to unlock more coffees"); }
  if (yes) { await track(me, "coffee_yes"); await track(me, "coffee_requested"); }
  await db.insert(swipes).values({ from: me, to, yes }).onConflictDoUpdate({ target: [swipes.from, swipes.to], set: { yes } });
  if (yes) {
    const [back] = await db.select().from(swipes).where(and(eq(swipes.from, to), eq(swipes.to, me), eq(swipes.yes, true)));
    const ex = await db.select().from(matches).where(or(and(eq(matches.a, me), eq(matches.b, to)), and(eq(matches.a, to), eq(matches.b, me))));
    if (!back && !to.startsWith("demo-")) { const [ru] = await db.select().from(users).where(eq(users.id, to)); await sendTemplate(ru?.email, "coffeeRequest", { from: short(s.user.name, s.user.email), base: base() }); await notify(to, short(s.user.name, s.user.email) + " would like to grab coffee", "Open Kave to accept or decline.", "/matches"); }
    if ((back || to.startsWith("demo-")) && !ex.length) {
      await db.insert(matches).values({ a: me, b: to });
      await track(me, "matched"); await track(to, "matched"); await track(me, "match_created");
      if (back) {
        const us = await db.select().from(users).where(inArray(users.id, [me, to]));
        for (const u of us) { await notify(u.id, "It's a match", "Pick a time and place for your coffee.", "/matches"); await sendTemplate(u.email, "match", { other: short(us.find((x) => x.id !== u.id)?.name, us.find((x) => x.id !== u.id)?.email), base: base() }); }
      }
    }
  }
  revalidatePath("/discover");
}
export async function schedule(fd) {
  const s = await auth(); if (!s?.user?.id) throw new Error("Sign in first");
  const id = String(fd.get("id") || "");
  const proposal = validateCoffeeProposal({ when: fd.get("when"), place: fd.get("place"), meetingCity: fd.get("meetingCity") });
  if (!proposal.ok) throw new Error(proposal.error);
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || (m.a !== s.user.id && m.b !== s.user.id)) throw new Error("Not your match");
  const changed = await db.update(matches).set({
    when: proposal.when, place: proposal.place, status: "proposed",
    proposedBy: s.user.id, proposedAt: new Date(),
    proposalReminded: false, reminded: false,
  }).where(and(eq(matches.id, id), isNull(matches.status))).returning({ id: matches.id });
  if (!changed.length) throw new Error("This coffee already has a proposal or is confirmed. Refresh to see the latest plan.");
  try { await track(s.user.id, "coffee_proposed"); }
  catch (e) { console.error("[coffee] proposal tracking failed", e?.message); }
  const [ou] = await db.select().from(users).where(eq(users.id, m.a === s.user.id ? m.b : m.a));
  try {
    await sendTemplate(ou?.email, "coffeeProposed", { from: short(s.user.name, s.user.email), when: fmt(proposal.when), place: proposal.place, base: base() });
  } catch (e) { console.error("[coffee] proposal email failed", e?.message); }
  try {
    await notify(ou?.id, short(s.user.name, s.user.email) + " suggested a coffee", "Accept or change the plan.", "/matches");
  } catch (e) { console.error("[coffee] proposal notification failed", e?.message); }
  revalidatePath("/matches");
}
export async function loadDemo() {
  const s = await auth(); if (!s || !isAdmin(s.user.email)) throw new Error("Admin only");
  const N = ["Noa", "Dan", "Maya", "Eitan", "Shira", "Yoni", "Tal", "Lior", "Avi", "Dana"], C = ["Jerusalem", "Tel Aviv", "Modi'in", "Beit Shemesh"];
  const R = ["Founder", "Marketer", "Developer", "Recruiter", "Investor", "Operator"], K = ["growth", "partnerships", "B2B SaaS", "AdTech", "fintech", "AI", "product", "sales"];
  for (let i = 0; i < 30; i++) {
    const id = `demo-${i}`;
    await db.insert(users).values({ id, name: `${N[i % 10]} ${String.fromCharCode(65 + i)}.` }).onConflictDoNothing();
    await db.insert(profiles).values({ userId: id, headline: R[i % 6], industry: K[i % 8], neighborhood: C[i % 4], skills: [K[i % 8], K[(i + 3) % 8]], isDemo: true }).onConflictDoNothing();
  }
  revalidatePath("/admin");
}

export async function deleteAccount() {
  const s = await auth(); if (!s) return; const id = s.user.id;
  await db.delete(swipes).where(or(eq(swipes.from, id), eq(swipes.to, id)));
  await db.delete(matches).where(or(eq(matches.a, id), eq(matches.b, id)));
  await db.delete(blocks).where(or(eq(blocks.from, id), eq(blocks.to, id)));
  await db.delete(events).where(eq(events.userId, id));
  await db.delete(messages).where(eq(messages.fromId, id));
  await db.delete(users).where(eq(users.id, id));
  await signOut({ redirectTo: "/" });
}

export async function blockUser(to, reason) {
  const s = await auth(); if (!s) return; const me = s.user.id, r = reason === "report" ? "report" : "block";
  await db.insert(blocks).values({ from: me, to, reason: r }).onConflictDoUpdate({ target: [blocks.from, blocks.to], set: { reason: r } });
  await db.delete(matches).where(or(and(eq(matches.a, me), eq(matches.b, to)), and(eq(matches.a, to), eq(matches.b, me))));
  revalidatePath("/discover"); revalidatePath("/matches");
}
export async function checkIn(fd) {
  const s = await auth();
  if (!s?.user?.id) return { ok: false, error: "Sign in again." };
  const id = String(fd.get("id") || "");
  const value = String(fd.get("met") || "");
  if (!id || !["yes", "no"].includes(value)) return { ok: false, error: "That check-in isn't valid." };
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || (m.a !== s.user.id && m.b !== s.user.id)) return { ok: false, error: "This isn't your coffee." };
  if (!m.when || m.status === "proposed") return { ok: false, error: "Confirm the booking before checking in." };
  const meetingAt = parseIsraelDateTime(m.when);
  if (!meetingAt || meetingAt > new Date()) return { ok: false, error: "You can check in after the scheduled coffee time." };
  if (m.met != null) return { ok: false, error: "You've already checked in for this coffee." };
  const changed = await db.update(matches).set({ met: value === "yes" })
    .where(and(eq(matches.id, id), isNull(matches.met)))
    .returning({ id: matches.id });
  if (!changed.length) return { ok: false, error: "This coffee was already checked in. Refresh to see the latest status." };
  if (value === "yes") {
    try { await track(s.user.id, "met"); await track(s.user.id, "coffee_completed"); }
    catch (e) { console.error("[coffee] completion tracking failed", e?.message); }
  }
  revalidatePath("/matches");
  revalidatePath("/profile");
  return { ok: true };
}

export async function savePhoto(dataUrl) {
  const s = await auth(); if (!s) return;
  await validatePhotoDataUrl(dataUrl);
  await db.update(users).set({ image: dataUrl }).where(eq(users.id, s.user.id));
  revalidatePath("/profile");
}
export async function sendThanks(fd) {
  const s = await auth(); if (!s) return; const id = fd.get("id");
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.met !== true || (m.a !== s.user.id && m.b !== s.user.id)) return;
  const text = t(fd.get("text"), 140); if (!text) return;
  await db.insert(thanks).values({ matchId: id, fromId: s.user.id, text, isPublic: fd.get("public") === "on" }).onConflictDoNothing();
  revalidatePath("/matches");
}

export async function trackEvent(name) {
  const s = await auth(); if (!s || !["invite_shared", "card_shared", "profile_opened"].includes(name)) return;
  await track(s.user.id, name);
  if (name === "invite_shared" || name === "card_shared") await track(s.user.id, "referral_shared");
}

// Share moments. "initiated" means the member opened a share action; "published" means they confirmed a LinkedIn post (optionally with its URL).
const CHANNELS = ["linkedin", "whatsapp", "copy", "native", "card"], MOMENTS = ["profile", "booked", "coffee", "milestone", "invite"];
export async function logShare(channel, moment) {
  const s = await auth(); if (!s || !CHANNELS.includes(channel) || !MOMENTS.includes(moment)) return null;
  await track(s.user.id, moment === "invite" ? "invite_shared" : "card_shared"); await track(s.user.id, "referral_shared");
  try { const [r] = await client`insert into share ("userId", channel, moment) values (${s.user.id}, ${channel}, ${moment}) returning id`; return r.id; } catch { return null; }
}
export async function confirmPosted(id, url) {
  const s = await auth(); if (!s || !id) return false;
  const u = String(url || "").trim(), ok = !u || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(posts|feed\/update|pulse)\//i.test(u);
  if (!ok) return false;
  try { await client`update share set status = 'published', "publishedAt" = now(), "postUrl" = ${u.slice(0, 300) || null} where id = ${id} and "userId" = ${s.user.id} and channel = 'linkedin'`; await track(s.user.id, "share_published"); return true; } catch { return false; }
}
// Coffee stories: optional, reviewed by an admin before anything is shown, and personal details need their own consent.
export async function submitStory(fd) {
  const s = await auth(); if (!s) return; const me = s.user.id, id = fd.get("id");
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.met !== true || (m.a !== me && m.b !== me)) return;
  const body = t(fd.get("body"), 600); if (!body || body.length < 20 || fd.get("consentStory") !== "on") return;
  try {
    await client`insert into story ("userId", "matchId", body, "consentStory", "consentDetails") values (${me}, ${id}, ${body}, true, ${fd.get("consentDetails") === "on"})
      on conflict ("matchId", "userId") where "matchId" is not null do update set body = excluded.body, "consentDetails" = excluded."consentDetails", status = 'pending', spotlight = false, "postUrl" = null, "reviewedAt" = null, "publishedAt" = null`;
    await track(me, "story_submitted");
  } catch (e) { console.error("[story] save failed", e?.message); }
  revalidatePath("/matches");
}
export async function withdrawStory(fd) {
  const s = await auth(); if (!s) return;
  try { await client`delete from story where id = ${String(fd.get("id"))} and "userId" = ${s.user.id}`; } catch {}
  revalidatePath("/matches");
}

const base = () => process.env.APP_URL || "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
export async function respond(fd) {
  const s = await auth();
  if (!s?.user?.id) return { ok: false, error: "Sign in again." };
  const id = String(fd.get("id") || "");
  const act = String(fd.get("a") || "");
  if (!id || !["accept", "cancel"].includes(act)) return { ok: false, error: "That action isn't valid." };

  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || (m.a !== s.user.id && m.b !== s.user.id)) return { ok: false, error: "This isn't your coffee." };
  if (m.status !== "proposed") return { ok: false, error: "This proposal has already changed. Refresh to see the latest plan." };

  const other = m.a === s.user.id ? m.b : m.a;
  if (act === "accept") {
    if (m.proposedBy === s.user.id || !m.when) return { ok: false, error: "You can only accept the other person's proposal." };
    const changed = await db.update(matches).set({ status: "confirmed" })
      .where(and(eq(matches.id, id), eq(matches.status, "proposed"), eq(matches.proposedBy, other)))
      .returning({ id: matches.id });
    if (!changed.length) return { ok: false, error: "This proposal has already changed. Refresh to see the latest plan." };
    try {
      await track(s.user.id, "booked");
      await track(other, "booked");
      await track(s.user.id, "coffee_confirmed");
    } catch (e) {
      console.error("[coffee] confirmation tracking failed", e?.message);
    }
  } else {
    const changed = await db.update(matches).set({ status: null, when: null, place: null, proposedBy: null, proposedAt: null, proposalReminded: false, reminded: false })
      .where(and(eq(matches.id, id), eq(matches.status, "proposed"), eq(matches.proposedBy, m.proposedBy)))
      .returning({ id: matches.id });
    if (!changed.length) return { ok: false, error: "This proposal has already changed. Refresh to see the latest plan." };
  }

  revalidatePath("/matches");
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${id}`);

  // The coffee state is the source of truth. Notification delivery must never
  // make a successful accept/withdraw look like a failed button press.
  const [ou] = await db.select().from(users).where(eq(users.id, other));
  try {
    await sendTemplate(ou?.email, act === "accept" ? "coffeeConfirmed" : "coffeeCancelled", { from: short(s.user.name, s.user.email), base: base() });
  } catch (e) {
    console.error("[coffee] response email failed", e?.message);
  }
  try {
    await notify(ou?.id, act === "accept" ? "Coffee confirmed" : "Coffee cancelled", short(s.user.name, s.user.email), "/matches");
  } catch (e) {
    console.error("[coffee] response notification failed", e?.message);
  }
  return { ok: true };
}
export async function sendMessage(fd) {
  try {
    const s = await auth(); if (!s) return { ok: false, error: "Sign in again" };
    const id = fd.get("id"), text = t(fd.get("text"), 500); if (!text) return { ok: false, error: "Write something first" };
    const [m] = await db.select().from(matches).where(eq(matches.id, id));
    if (!m || (m.a !== s.user.id && m.b !== s.user.id)) return { ok: false, error: "Not your match" };
    const prev = (await db.select().from(messages).where(eq(messages.matchId, id))).sort((x, y) => y.at - x.at)[0];
    await db.insert(messages).values({ matchId: id, fromId: s.user.id, text });
    try {
      if (!prev || prev.fromId !== s.user.id) {
        const [ou] = await db.select().from(users).where(eq(users.id, m.a === s.user.id ? m.b : m.a));
        await sendTemplate(ou?.email, "newMessage", { from: short(s.user.name, s.user.email), text, base: base() }); await notify(ou?.id, "New message from " + short(s.user.name, s.user.email), String(text).slice(0, 80), `/inbox/${id}`);
      }
    } catch (e) { console.error("[message] notify failed", e?.message); }
    await track(s.user.id, "message_sent"); revalidatePath("/matches"); revalidatePath("/inbox"); revalidatePath(`/inbox/${id}`);
    return { ok: true };
  } catch (e) { console.error("[message] send failed", e?.message); return { ok: false, error: "Couldn't send. Try again." }; }
}
export async function markMessagesRead(matchId) {
  const s = await auth(); if (!s?.user?.id || !matchId) return;
  const id = String(matchId);
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || (m.a !== s.user.id && m.b !== s.user.id)) return;
  await db.update(messages).set({ readAt: new Date() }).where(and(
    eq(messages.matchId, id), ne(messages.fromId, s.user.id), isNull(messages.readAt)
  ));
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${id}`);
}
export async function toggleFree() {
  const s = await auth(); if (!s) return;
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id)); if (!p) return;
  const on = p.freeUntil && p.freeUntil > new Date();
  const end = new Date(); end.setDate(end.getDate() + ((7 - end.getDay()) % 7 || 7)); end.setHours(23, 59, 0, 0);
  await db.update(profiles).set({ freeUntil: on ? null : end }).where(eq(profiles.userId, s.user.id));
  revalidatePath("/discover");
}
export async function makeIntro(fd) {
  const s = await auth(); if (!s) return; const me = s.user.id, x = fd.get("a"), y = fd.get("b");
  if (!x || !y || x === y) return;
  const mine = await db.select().from(matches).where(or(eq(matches.a, me), eq(matches.b, me)));
  const ok = (u) => mine.some((m) => m.met === true && (m.a === u || m.b === u));
  if (!ok(x) || !ok(y)) return;
  await db.insert(intros).values({ byId: me, a: x, b: y, note: t(fd.get("note"), 200) });
  const us = await db.select().from(users).where(inArray(users.id, [x, y]));
  for (const u of us) await sendTemplate(u.email, "intro", { by: short(s.user.name, s.user.email), other: short(us.find((z) => z.id !== u.id)?.name, us.find((z) => z.id !== u.id)?.email), base: base() });
  await track(me, "intro_made"); revalidatePath("/matches");
}
export async function answerIntro(fd) {
  const s = await auth(); if (!s) return; const me = s.user.id, id = fd.get("id"), yes = fd.get("yes") === "1";
  const [i] = await db.select().from(intros).where(eq(intros.id, id));
  if (!i || (i.a !== me && i.b !== me)) return;
  const set = i.a === me ? { aYes: yes } : { bYes: yes };
  await db.update(intros).set(set).where(eq(intros.id, id));
  if ((set.aYes ?? i.aYes) && (set.bYes ?? i.bYes)) {
    const ex = await db.select().from(matches).where(or(and(eq(matches.a, i.a), eq(matches.b, i.b)), and(eq(matches.a, i.b), eq(matches.b, i.a))));
    const bl = await db.select().from(blocks).where(or(and(eq(blocks.from, i.a), eq(blocks.to, i.b)), and(eq(blocks.from, i.b), eq(blocks.to, i.a))));
    if (!ex.length && !bl.length) { await db.insert(matches).values({ a: i.a, b: i.b }); await track(i.a, "intro_accepted"); await track(i.b, "intro_accepted"); }
  }
  revalidatePath("/matches");
}

export async function hideThanks(fd) {
  const s = await auth(); if (!s) return; const id = fd.get("id");
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || (m.a !== s.user.id && m.b !== s.user.id)) return;
  await client`update thanks set hidden = true where "matchId" = ${id} and "fromId" <> ${s.user.id}`;
  revalidatePath("/matches");
}
export async function toggleSave(target) {
  const s = await auth(); if (!s || target === s.user.id) return;
  await toggleSaved(client, s.user.id, target);
  revalidatePath("/saved"); revalidatePath("/member/" + target);
}
export async function joinCircleAction(slug) { const s = await auth(); if (!s) return; await joinCircle(client, slug, s.user.id); revalidatePath("/c/" + slug); }
export async function leaveCircle(slug) { const s = await auth(); if (!s) return; await client`delete from circle_member where "circleSlug" = ${slug} and "userId" = ${s.user.id}`; revalidatePath("/c/" + slug); }
export async function savePush(sub) {
  const s = await auth(); if (!s || !sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return;
  await savePushSub(client, s.user.id, sub);
}
