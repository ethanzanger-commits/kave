import { auth } from "@/auth";
import AuthForm from "./AuthForm";
import SafePhoto from "./SafePhoto";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db, client } from "@/db";
import { profiles, users } from "@/schema";
import { eq } from "drizzle-orm";
import { communityStats } from "@/lib/community";
import { homeFaces } from "@/lib/social";
import { short } from "@/lib/leaders";
export default async function Home() {
  if ((await auth())?.user?.id) redirect("/discover");
  const stats = process.env.VERCEL_ENV === "preview" ? null : await communityStats(client);
  const faces = await homeFaces(client).catch(() => []);
  const ref = (await cookies()).get("ref")?.value; let from = null;
  if (ref) { const [r] = await db.select({ n: users.name }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(profiles.refCode, ref)); from = r?.n?.split(" ")[0]; }
  return (
    <main className="wide">
      <header className="top"><a className="logo" href="/" style={{ textDecoration: "none" }}>kave<span>.</span></a><a className="toplink" href="/login">Log in</a></header>
      {from && <p className="why"><b>{from} invited you.</b> Join and you both get a head start.</p>}
      <div className="hero">
        <div>
          <h1 className="display">Meet someone worth knowing, over coffee.</h1>
          <p className="lead">Kave introduces you to professionals across Israel, and tells you why you two should meet. When you both say yes, you pick a café and go.</p>
          <AuthForm id="email" cta="Get started, it's free" tone="accent" />
          <p className="hint" style={{ marginTop: ".8rem" }}>Free for individual members. <a href="#how">See how it works</a></p>
          {stats?.count > 0 && <p className="proof"><span><b>{stats.count}</b>{stats.count === 1 ? "professional has" : "professionals have"} joined</span></p>}
        </div>
        <div>
          {faces.length > 0 ? <section className="home-people" aria-label="Real Kave members">
            <h2>Good conversations start here.</h2>
            <p className="meta">A few of the professionals already on Kave.</p>
            <ul className="members-strip">{faces.slice(0, 4).map((f) => <li key={f.id}><div className="photo-frame"><SafePhoto src={"/api/photo/" + f.id} name={short(f.name, f.email)} width={240} height={300} /></div><b>{short(f.name, f.email)}</b><small>{f.headline}</small></li>)}</ul>
          </section> : <section className="intro-card" aria-label="Meet professionals across Israel">
            <div className="head"><div className="mono" aria-hidden="true">K</div><div><h2 style={{ margin: 0 }}>Your next good conversation</h2><p className="role" style={{ margin: 0 }}>Starts with a real introduction.</p></div></div>
            <div className="body"><section className="reasons"><h3>People. Ideas. Coffee.</h3><dl><div><dt>Find people worth knowing</dt><dd>Meet professionals across Israel, beyond your usual circle.</dd></div><div><dt>See why you should meet</dt><dd>Every introduction gives you a reason to start talking.</dd></div></dl></section></div>
          </section>}
        </div>
      </div>
      {faces.length > 4 && <section aria-label="More Kave members"><h2>More people on Kave</h2><ul className="members-strip">{faces.slice(4, 8).map((f) => <li key={f.id}><div className="photo-frame"><SafePhoto src={"/api/photo/" + f.id} name={short(f.name, f.email)} width={240} height={300} /></div><b>{short(f.name, f.email)}</b><small>{f.headline}</small></li>)}</ul></section>}
      <section id="how"><h2>How it works</h2>
        <ol className="steps2">
          <li><span><b>Tell us a little about you.</b> Name, photo, city and a headline. About a minute. Add the rest whenever you like.</span></li>
          <li><span><b>See who you should meet, and why.</b> Every introduction shows what you have in common and what you could learn from each other.</span></li>
          <li><span><b>Pick a café and a time.</b> When you both say yes, you choose a public café and go. No feeds, no pitching.</span></li>
        </ol>
      </section>
      <section className="card"><h2>Ready for a good conversation?</h2><p className="lead" style={{ marginBottom: ".6rem" }}>Free for individual members.</p><AuthForm id="email2" cta="Get started, it's free" tone="accent" /></section>
      <p><small><a href="/how-to">More on how it works</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></small></p>
    </main>
  );
}
