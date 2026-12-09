import { db } from "@/db";
import { profiles, users } from "@/schema";
import { and, eq } from "drizzle-orm";
import { isValidReferralCode } from "./referral.js";
// Public share data: first name and headline only, and only for completed (18+) profiles.
export async function who(code) {
  if (!isValidReferralCode(code)) return null;
  try {
    const [r] = await db.select({ n: users.name, h: profiles.headline }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(and(eq(profiles.refCode, code), eq(profiles.ageOk, true)));
    return r ? { first: (r.n || "A friend").split(" ")[0], headline: r.h || "" } : null;
  } catch { return null; }
}
