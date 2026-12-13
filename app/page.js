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
  const stats = await communityStats(client);
  const faces = await homeFaces(client).catch(() => []);
  const ref = (await cookies()).get("ref")?.value;
  let from = null;
  if (ref) {
    const [r] = await db.select({ n: users.name }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(profiles.refCode, ref));
    from = r?.n?.split(" ")[0];
  }

  return (
    <main className="wide landing">
      <header className="top landing-top">
        <a className="logo" href="/" style={{ textDecoration: "none" }}>kave<span>.</span></a>
        <div className="landing-top-right">
          <span className="landing-location">A better kind of networking, across Israel</span>
          <a className="toplink" href="/login">Log in</a>
        </div>
      </header>

      {from && <p className="why"><b>{from} invited you.</b> Join Kave and meet someone worth knowing.</p>}

      <section className="hero landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow"><span /> THE INTERNET'S CAFÉ</p>
          <h1 className="display">Good people.<br />Better conversations.<br /><em>One coffee at a time.</em></h1>
          <p className="lead">A thoughtful introduction can change your week — or your career. Kave connects you with interesting professionals across Israel, and gives you a real reason to meet.</p>
          <div className="landing-signup">
            <AuthForm id="email" cta="Join Kave — it's free" tone="accent" />
            <p className="hint">Free for individuals. No swiping endlessly. No awkward cold pitch.</p>
          </div>
          {stats.count > 0 && (
            <div className="landing-proof">
              <div className="landing-proof-avatars" aria-hidden="true">
                {faces.slice(0, 4).map((f) => <span key={f.id}>{f.name?.trim()?.[0] || "K"}</span>)}
              </div>
              <p><b>{stats.count.toLocaleString()}+</b> professionals are already part of the community</p>
            </div>
          )}
        </div>

        <div className="landing-visual">
          <div className="landing-photo-note">A little less networking.<br /><strong>A lot more connecting.</strong></div>
          <div className="intro-card landing-intro" aria-label="Example introduction, illustrative">
            <div className="head">
              <div className="mono" aria-hidden="true">N</div>
              <div><h2 style={{ margin: 0 }}>Noa K.</h2><p className="role" style={{ margin: 0 }}>Product designer · Tel Aviv</p></div>
              <span className="landing-match-mark">✳</span>
            </div>
            <div className="body">
              <p className="landing-card-kicker">YOUR INTRODUCTION</p>
              <h3>Why you two should meet</h3>
              <section className="reasons">
                <dl>
                  <div><dt>Different strengths, shared ambition</dt><dd>You bring growth experience. Noa is building a new product team.</dd></div>
                  <div><dt>A useful conversation goes both ways</dt><dd>Swap perspectives, ideas and introductions over coffee.</dd></div>
                </dl>
              </section>
              <span className="fakebtn" aria-hidden="true">Ask for a coffee</span>
            </div>
            <p className="note">An illustrative Kave introduction</p>
          </div>
          <div className="landing-stamp"><span>✳</span> ISRAEL, ONE COFFEE AT A TIME</div>
        </div>
      </section>

      <section className="landing-people" aria-label="Kave community">
        <div><p className="landing-eyebrow">A COMMUNITY, NOT A FEED</p><h2>Meet beyond your usual circle.</h2></div>
        <p>People building, creating, leading and figuring out what comes next — from across Israel.</p>
      </section>

      {faces.length >= 3 && (
        <ul className="members-strip landing-members">
          {faces.slice(0, 4).map((f) => (
            <li key={f.id}>
              <div className="photo-frame"><SafePhoto src={"/api/photo/" + f.id} name={short(f.name, f.email)} width={240} height={300} /></div>
              <b>{short(f.name, f.email)}</b><small>{f.headline}</small>
            </li>
          ))}
        </ul>
      )}

      <section className="landing-how" id="how">
        <div className="landing-section-intro">
          <p className="landing-eyebrow">SIMPLE BY DESIGN</p>
          <h2>From introduction<br />to actual connection.</h2>
          <p>Less time managing a network. More time building relationships that matter.</p>
        </div>
        <div className="landing-steps">
          <article><span>01</span><h3>Tell us who you are</h3><p>Build a thoughtful profile around your work, interests and what you can offer.</p></article>
          <article><span>02</span><h3>Get a meaningful match</h3><p>See who might be worth meeting — and why the conversation could matter to both of you.</p></article>
          <article><span>03</span><h3>Take it to coffee</h3><p>If you both say yes, choose a café and a time. The relationship starts offline.</p></article>
        </div>
      </section>

      <section className="landing-bottom-cta">
        <p className="landing-eyebrow">YOUR NEXT GOOD CONVERSATION</p>
        <h2>Your next opportunity<br />might start over coffee.</h2>
        <p>Join a growing community of professionals across Israel.</p>
        <AuthForm id="email2" cta="Find your people" tone="accent" />
        <small>Free for individual members.</small>
      </section>

      <footer className="landing-footer">
        <a className="logo" href="/" style={{ textDecoration: "none" }}>kave<span>.</span></a>
        <p><a href="/how-to">How it works</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
        <small>Good conversations are worth making time for.</small>
      </footer>
    </main>
  );
}
