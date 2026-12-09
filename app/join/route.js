import { client } from "@/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { normalizeReferralChannel, resolveReferrer } from "@/lib/referral";
import { track } from "@/lib/track";
// A referral link: /join?ref=CODE&src=linkedin&m=booked. Remembers who invited the visitor and which channel the link was shared on.
export async function GET(req) {
  const sp = new URL(req.url).searchParams, ref = sp.get("ref");
  const src = normalizeReferralChannel(sp.get("src")), m = /^[a-z]{3,12}$/.test(sp.get("m") || "") ? sp.get("m") : null;
  const referrerId = await resolveReferrer(ref, async (code) => {
    const [r] = await client`select "userId" from profile where "refCode" = ${code} and "ageOk" = true`;
    return r?.userId;
  });
  if (referrerId) {
    const ck = await cookies(), opt = { maxAge: 60 * 60 * 24 * 30, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" };
    ck.set("ref", ref, opt);
    if (src) ck.set("rch", src, opt); else ck.delete("rch");
    await track(referrerId, "ref_visit");
    try { await client`insert into referral_visit (referrer, channel, moment) values (${referrerId}, ${src}, ${m})`; } catch {}
  }
  redirect("/");
}
