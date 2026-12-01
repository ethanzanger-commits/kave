import { client } from "@/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
// A referral link: /join?ref=CODE&src=linkedin&m=booked. Remembers who invited the visitor and which channel the link was shared on.
export async function GET(req) {
  const sp = new URL(req.url).searchParams, ref = sp.get("ref");
  const src = /^[a-z]{3,12}$/.test(sp.get("src") || "") ? sp.get("src") : null, m = /^[a-z]{3,12}$/.test(sp.get("m") || "") ? sp.get("m") : null;
  if (ref && /^[a-z0-9]{4,12}$/.test(ref)) {
    const ck = await cookies(), opt = { maxAge: 60 * 60 * 24 * 30, httpOnly: true, sameSite: "lax" };
    ck.set("ref", ref, opt); if (src) ck.set("rch", src, opt);
    try {
      const [r] = await client`select "userId" from profile where "refCode" = ${ref}`;
      if (r) { await client`insert into event ("userId", name) values (${r.userId}, 'ref_visit')`; try { await client`insert into referral_visit (referrer, channel, moment) values (${r.userId}, ${src}, ${m})`; } catch {} }
    } catch {}
  }
  redirect("/");
}
