import Nav from "../Nav";
import ShareMoment from "../ShareMoment";
import Impact from "../Impact";
import Icon from "../Icon";
import { auth, signOut } from "@/auth";
import { db, client } from "@/db";
import { communityStats } from "@/lib/community";
import Milestone from "../Milestone";
import Flair from "../Flair";
import { cookies } from "next/headers";
import PushButton from "../PushButton";
import { winnerMap } from "@/lib/leaders";
import { profiles, accounts, users, swipes, matches } from "@/schema";
import { missing, depth, strength } from "@/lib/complete";
import { trackOnce } from "@/lib/track";
import { captureReferralAttribution, reconcileReferralAttribution } from "@/lib/referral";
import { and, eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import ProfileForm from "../ProfileForm";
import { disconnectLinkedIn, deleteAccount } from "../actions";
export default async function Profile() {
  const s = await auth(); if (!s?.user?.id) redirect("/");
  const id = s.user.id;
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, id));
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (u) {
    const ck = await cookies(), rf = ck.get("ref")?.value, cr = ck.get("circle")?.value, sc = ck.get("src")?.value;
    const lookupById = async (referrerId) => {
      const [o] = await client`select u.id from "user" u join profile p on p."userId" = u.id and p."ageOk" = true where u.id = ${referrerId} and u.id <> ${id}`;
      return o?.id;
    };
    const { user: capturedUser } = await captureReferralAttribution({
      userId: id,
      source: u.source,
      userReferrerId: u.referredBy,
      profileReferrerId: p?.invitedBy,
      storedChannel: u.referralChannel,
      code: rf,
      channel: ck.get("rch")?.value,
      fallbackSource: cr && /^[a-z0-9-]{1,40}$/.test(cr) ? "circle:" + cr : sc || "direct",
      lookupById,
      lookupByCode: async (code) => {
        const [o] = await client`select "userId" from profile where "refCode" = ${code} and "ageOk" = true`;
        return o?.userId;
      },
      claim: async (attribution) => {
        const [o] = await client`update "user" set source = ${attribution.source}, "referredBy" = ${attribution.referredBy}, "referralChannel" = ${attribution.referralChannel} where id = ${id} and source is null returning source, "referredBy", "referralChannel"`;
        return o || null;
      },
      read: async () => {
        const [o] = await client`select source, "referredBy", "referralChannel" from "user" where id = ${id}`;
        return o || u;
      },
    });
    const { referredBy } = await reconcileReferralAttribution({
      userId: id,
      user: capturedUser,
      profileReferrerId: p?.invitedBy,
      lookupById,
      update: async (current, referrerId, channel) => {
        const [o] = await client`update "user" set "referredBy" = ${referrerId}, "referralChannel" = ${channel}
          where id = ${id} and "referredBy" is not distinct from ${current.referredBy}
            and "referralChannel" is not distinct from ${current.referralChannel}
          returning source, "referredBy", "referralChannel"`;
        return o || null;
      },
      read: async () => {
        const [o] = await client`select source, "referredBy", "referralChannel" from "user" where id = ${id}`;
        return o || null;
      },
    });
    if (p && p.invitedBy !== referredBy) {
      await db.update(profiles).set({ invitedBy: referredBy }).where(eq(profiles.userId, id));
    }
  }
  const miss = missing(p, u?.image);
  if (!p?.ageOk) await trackOnce(id, "profile_started");
  const stats = process.env.VERCEL_ENV === "preview" ? null : await communityStats(client);
  const win = await winnerMap(client);
  const more = depth(p), pct = strength(p);
  const sw = (await db.select().from(swipes).where(eq(swipes.from, id))).length;
  const ms = await db.select().from(matches).where(or(eq(matches.a, id), eq(matches.b, id)));
  const step = miss.length ? ["Finish the basics", `Still needed: ${miss.join(", ")}. Then you can start meeting people.`, ""]
    : sw === 0 ? ["Meet your first people", "Go to Discover and ask for a coffee with someone who looks interesting.", "/discover"]
    : ms.length === 0 ? ["Waiting for a reply", "A coffee needs a yes from both of you.", "/invite"]
    : !ms.some((m) => m.when && m.status !== "proposed") ? ["Book your coffee", "Open My Coffees, pick a café and a time.", "/matches"]
    : ["Bring someone along", "Invite someone you think would enjoy it.", "/invite"];
  const linked = (await db.select().from(accounts).where(and(eq(accounts.userId, id), eq(accounts.provider, "linkedin")))).length > 0;
  return (
    <main>
      <Nav minimal={miss.length > 0} />
      <div className="who" style={{ margin: "1rem 0" }}>
        {u?.image ? <img src={`/api/photo/${id}`} alt="" width="56" height="56" loading="eager" decoding="async" /> : <div className="avatar">{(s.user.name || "?")[0]}</div>}
        <div><h1 style={{ margin: 0 }}>{s.user.name || "Welcome"}</h1>
          {linked && <span className="badge" style={{ marginLeft: 0 }}>Connected with LinkedIn</span>}</div>
      </div>
      {p?.linkedinUrl && <a href={p.linkedinUrl} target="_blank" rel="noopener noreferrer">View LinkedIn profile</a>}
      {miss.length > 0 && <div className="card"><h2>Four quick things</h2><p>Name, photo, city, headline. The rest can wait.</p></div>}
      {(win[id] || []).length > 0 && <div className="card"><h2>Monthly winner</h2><p><Flair cats={win[id]} /></p><p style={{ margin: 0 }}>You won last month, so you have special flair and priority in search all month.</p></div>}
      {!/\S+\s+\S+/.test(u?.name || "") && <p className="why">Add your first and last name below so people see who you are.</p>}
      {process.env.VAPID_PUBLIC_KEY && <PushButton vapid={process.env.VAPID_PUBLIC_KEY} />}
      {stats && <Milestone stats={stats} />}
      {!miss.length && more.length > 0 && <div className="card"><small>{pct}% complete</small><h2>Better introductions</h2><ul className="todo">{more.map((x) => <li key={x.k}>{x.label}</li>)}</ul><a className="chip" href="#more"><Icon n="user" /> Add</a></div>}
      <div className="card"><small>Your next step</small><h2>{step[0]}</h2><p>{step[1]}</p>{step[2] && <a className="chip" href={step[2]}>Let's go</a>}</div>
      {!miss.length && <Impact id={id} code={p?.refCode} />}
      <div id="more" />
      <ProfileForm image={u?.image ? `/api/photo/${id}` : ""} initial={{ ...(p || {}), updatedAt: undefined, userId: undefined, name: u?.name || "" }} />
      <div className="row">
        {linked && <form action={disconnectLinkedIn}><button>Disconnect LinkedIn</button></form>}
        <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}><button>Sign out</button></form>
        <form action={deleteAccount}><button>Delete my account</button></form>
      </div>
    </main>
  );
}
