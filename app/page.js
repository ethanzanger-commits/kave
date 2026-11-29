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
          <p className="kicker">Coffee for professionals in Israel</p>
          <h1 className="display">Meet someone worth knowing, over coffee.</h1>
          <p className="lead">Kave introduces you to professionals across Israel, and tells you why you two should meet. When you both say yes, you pick a café and go.</p>
          <AuthForm id="email" cta="Get started, it's free" />
          <p className="hint" style={{ marginTop: ".8rem" }}><a href="#how">See how it works</a></p>
        </div>
        <div>
          <div className="intro-card" aria-label="Example introduction, illustrative">
            <span className="tag">Example introduction (illustrative)</span>
            <div className="who"><div className="avatar" aria-hidden="true">N</div><div><b>Noa K.</b><p className="role" style={{ margin: 0 }}>Product designer, Tel Aviv</p></div></div>
            <dl className="reasons" style={{ borderTop: 0, paddingTop: 0 }}><div><dt>Why you two</dt><dd>You both work in product design, and she's hiring her first engineer, which you can help with.</dd></div><div><dt>Could learn from each other</dt><dd>You: hiring. Her: design systems.</dd></div></dl>
            <span className="fakebtn" aria-hidden="true">Ask for coffee</span>
          </div>
          {faces.length >= 3 && <section><h2>Some of the people on Kave</h2><ul className="faces">{faces.map((f) => <li key={f.id}><img src={"/api/photo/" + f.id} alt="" width="120" height="150" loading="lazy" /><b>{short(f.name, f.email)}</b><small>{f.headline}</small></li>)}</ul></section>}
        </div>
      </div>
      <section id="how"><h2>How it works</h2>
        <ol className="steps2">
          <li><span><b>Tell us a little about you.</b> Name, photo, city, what you do. A CV can fill in the rest. About two minutes.</span></li>
          <li><span><b>See who you should meet, and why.</b> Every introduction shows what you have in common and what you could learn from each other.</span></li>
          <li><span><b>Pick a café and a time.</b> When you both say yes, you choose a public café and go. No feeds, no pitching.</span></li>
        </ol>
      </section>
      {stats.count > 0 && <section><h2>The community</h2><p className="count"><b>{stats.count}</b> {stats.count === 1 ? "professional has" : "professionals have"} joined Kave so far.</p></section>}
      <section className="card"><h2>Ready for a good conversation?</h2><p className="lead" style={{ marginBottom: ".6rem" }}>Free for individual members.</p><AuthForm id="email2" cta="Get started, it's free" /></section>
      <p><small><a href="/how-to">More on how it works</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></small></p>
    </main>
  );
}
