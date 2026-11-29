import { auth } from "@/auth";
import AuthForm from "./AuthForm";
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
  const stats = await communityStats(client);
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
          {stats.count > 0 && <p className="proof"><span><b>{stats.count}</b>{stats.count === 1 ? "professional has" : "professionals have"} joined</span>{stats.foundingLeft > 0 && stats.foundingLeft < 50 && <span><b>{stats.foundingLeft}</b>Founding 50 spots left</span>}</p>}
        </div>
        <div>
          <div className="intro-card" aria-label="Example introduction, illustrative">
            <div className="head"><div className="mono" aria-hidden="true">N</div><div><h2 style={{ margin: 0 }}>Noa K.</h2><p className="role" style={{ margin: 0 }}>Product designer at a Tel Aviv startup</p></div></div>
            <div className="body">
              <section className="reasons"><h3>Why you two should meet</h3><dl><div><dt>You both work in product design</dt><dd>And she's hiring her first engineer, which you can help with.</dd></div><div><dt>You could learn from each other</dt><dd>You: hiring. Her: design systems.</dd></div></dl></section>
              <span className="fakebtn" aria-hidden="true">I'd like to meet</span>
            </div>
            <p className="note">Example introduction, illustrative. Not a real member.</p>
          </div>
        </div>
      </div>
      {faces.length >= 3 && <section aria-label="Members"><h2>People on Kave</h2><ul className="members-strip">{faces.slice(0, 4).map((f) => <li key={f.id}><div className="photo-frame"><img src={"/api/photo/" + f.id} alt="" width="240" height="300" loading="lazy" /></div><b>{short(f.name, f.email)}</b><small>{f.headline}</small></li>)}</ul></section>}
      <section id="how"><h2>How it works</h2>
        <ol className="steps2">
          <li><span><b>Tell us a little about you.</b> Name, photo, city, what you do. A CV can fill in the rest. About two minutes.</span></li>
          <li><span><b>See who you should meet, and why.</b> Every introduction shows what you have in common and what you could learn from each other.</span></li>
          <li><span><b>Pick a café and a time.</b> When you both say yes, you choose a public café and go. No feeds, no pitching.</span></li>
        </ol>
      </section>
      <section className="card"><h2>Ready for a good conversation?</h2><p className="lead" style={{ marginBottom: ".6rem" }}>Free for individual members.</p><AuthForm id="email2" cta="Get started, it's free" tone="accent" /></section>
      <p><small><a href="/how-to">More on how it works</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></small></p>
    </main>
  );
}
