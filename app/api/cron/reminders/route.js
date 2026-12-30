import { db } from "@/db";
import { matches, users, profiles } from "@/schema";
import { eq, inArray } from "drizzle-orm";
import { sendMail } from "@/lib/mail";
import { fmt } from "@/lib/fmt";
import { cheatEmail } from "@/lib/cheat";
import { copy } from "@/lib/emails";
import { short } from "@/lib/leaders";
import { allDelivered } from "@/lib/reminder-delivery";
export const maxDuration = 60;
const day = (ms) => new Date(Date.now() + ms).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
const confirmed = (m) => m.when && (m.status === "confirmed" || m.status == null);
export async function GET(req) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("no", { status: 401 });
  const base = process.env.APP_URL || "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const all = await db.select().from(matches);
  let sent = 0, proposalReminders = 0;

  // Nudge only the person who has not answered, 24 hours after a proposal.
  const pending = all.filter((m) => m.status === "proposed" && m.proposedAt && !m.proposalReminded
    && Date.now() - new Date(m.proposedAt).getTime() >= 24 * 60 * 60 * 1000 && m.proposedBy);
  for (const m of pending) {
    const recipientId = m.proposedBy === m.a ? m.b : m.a;
    const [recipient] = await db.select().from(users).where(eq(users.id, recipientId));
    const [proposer] = await db.select().from(users).where(eq(users.id, m.proposedBy));
    if (!recipient?.email) continue;
    const [subject, body] = copy("coffeeProposalReminder", {
      from: short(proposer?.name, proposer?.email), when: fmt(m.when), place: m.place, base,
    });
    if (await sendMail(recipient.email, subject, body)) {
      await db.update(matches).set({ proposalReminded: true }).where(eq(matches.id, m.id));
      proposalReminders++;
    }
  }

  for (const m of all.filter((x) => confirmed(x) && x.when.startsWith(day(864e5)) && !x.reminded)) {
    const us = await db.select().from(users).where(inArray(users.id, [m.a, m.b]));
    const deliveryResults = [];
    for (const u of us) {
      const other = us.find((x) => x.id !== u.id);
      const ok = await sendMail(u.email, ...copy("dayBefore", {
        other: short(other?.name, other?.email),
        when: fmt(m.when), place: m.place, base,
      }));
      deliveryResults.push(ok);
      if (ok) sent++;
    }
    // Keep the job retryable if either recipient failed; never mark an undelivered batch complete.
    if (allDelivered(deliveryResults, 2)) {
      await db.update(matches).set({ reminded: true }).where(eq(matches.id, m.id));
    }
  }

  for (const m of all.filter((x) => confirmed(x) && x.when.startsWith(day(0)) && !x.cheatSent)) {
    const us = await db.select().from(users).where(inArray(users.id, [m.a, m.b]));
    const ps = await db.select().from(profiles).where(inArray(profiles.userId, [m.a, m.b]));
    const deliveryResults = [];
    for (const u of us) {
      const me = ps.find((p) => p.userId === u.id), other = ps.find((p) => p.userId !== u.id), ou = us.find((x) => x.id !== u.id);
      if (!me || !other) {
        deliveryResults.push(false);
        continue;
      }
      const nm = short(ou?.name, ou?.email);
      const [subject, intro] = copy("morningOf", { other: nm });
      const ok = await sendMail(u.email, subject, intro + "\n\n" + cheatEmail(me, other, nm, m, base));
      deliveryResults.push(ok);
      if (ok) sent++;
    }
    if (allDelivered(deliveryResults, 2)) {
      await db.update(matches).set({ cheatSent: true }).where(eq(matches.id, m.id));
    }
  }
  return Response.json({ sent, proposalReminders });
}
