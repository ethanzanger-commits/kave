import Nav from "../Nav";
import { ACHIEVEMENTS } from "@/lib/rewards";
export const metadata = { title: "How kave works" };
const Step = ({ n, title, children }) => <div className="card"><h2>{n}. {title}</h2>{children}</div>;
export default function HowTo() {
  return (
    <main>
      <Nav />
      <h1>How kave works</h1>
      <p className="lead">Five steps from sign-up to a real coffee.</p>
      <Step n={1} title="Build your profile"><p>Add your name, a photo, your city and a headline. That takes about a minute and gets you in. Later, add a few lines about you, what you can help with and what you want to learn, so introductions get better. A CV (PDF, Word or your LinkedIn data ZIP) can fill most of it in.</p></Step>
      <Step n={2} title="Meet people"><p>On <b>Discover</b>, you see one person at a time with a line on why you two might click. Tap <b>Ask for a coffee</b> if you'd like to meet, or <b>Show me someone else</b>. <b>People</b> shows everyone so you can pick for yourself. Tap <b>I'm free for coffee this week</b> to show up higher.</p></Step>
      <Step n={3} title="Match and say hi"><p>When they say yes, you're matched. Find it under <b>My Coffees</b>, send a one-line hello, and use the conversation topics if you're stuck.</p></Step>
      <Step n={4} title="Book it"><p>Pick a café (the map shows nearby ones) and a time. The other person gets an email and can accept, decline, or suggest another time. Once it's confirmed you get a map, a calendar link and a cheat sheet. On the morning of your coffee we email you the cheat sheet again.</p></Step>
      <Step n={5} title="After the coffee"><p>Tell us if it happened and send a one-line thanks. If it was a good one, you can share the story with Kave, or introduce them to another person you've met.</p></Step>
      <div className="card">
        <h2>Achievements</h2>
        <p>Achievements reward real participation: friends who join and finish their profile, and coffees that actually happen.</p>
        {ACHIEVEMENTS.map((a) => <div key={a.slug} style={{ display: "flex", gap: ".8rem", alignItems: "center", margin: ".5rem 0" }}><img className="badgeimg" src={`/badges/${a.slug}.svg`} alt="" width="48" height="48" /><p style={{ margin: 0 }}><b>{a.name}</b>: {a.blurb} {a.perk}.</p></div>)}
        <p>Get your link and see your impact on the <a href="/invite">Invite</a> page.</p>
      </div>
      <div className="card"><h2>Monthly leaderboards</h2>
        <p>Two boards reset every month: <b>most converted invites</b> (friends who join through your link and finish their profile) and <b>most coffee dates</b> (coffees confirmed as having happened). See the top 5 on <a href="/leaderboard">Leaders</a>.</p>
        <p>The winner of each board gets special flair on their profile and <b>priority in search</b> for the whole next month. New members also show first for their first week under <b>Who's new</b>. If there's a tie, we pick one winner.</p></div>
      <div className="card"><h2>Staying safe</h2><p>Meet in a public place and tell a friend where you're going. Use <b>Block</b> or <b>Report</b> on any card. You can delete your account and data any time from your Profile page.</p></div>
      <div className="card"><h2>Questions</h2>
        <p><b>Why can't I see anyone?</b> Finish the basics first: name, photo, city and headline.</p>
        <p><b>Stop the weekly email?</b> Untick it on your Profile page.</p>
        <p><b>Wrong details from my CV?</b> Edit anything before you save.</p></div>
    </main>
  );
}
