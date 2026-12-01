"use client";
import { useState } from "react";
import { logShare, confirmPosted } from "./actions";
import Icon from "./Icon";
// One sharing component for every moment: after profile, after booking, after a coffee, at milestones and on the invite page.
// Sharing is always optional. LinkedIn can't tell us a post went live, so we record "started" on tap and "published" only when the member says so.
const COPY = {
  profile: (l) => `I've joined Kave, a community that gets professionals across Israel out for coffee with people they wouldn't otherwise meet.\n\nIf that sounds good, here's my link: ${l}`,
  booked: (l) => `Another good conversation coming up. I've got a coffee booked with someone I met through Kave.\n\nIf you'd like to meet someone new over coffee, here's my link: ${l}`,
  coffee: (l) => `I met someone through Kave this week, a person I wouldn't have crossed paths with otherwise. It was a good conversation.\n\nIf you'd like a few of those, here's my link: ${l}`,
  milestone: (l, n) => `${n} ${n === 1 ? "coffee" : "coffees"} through Kave so far, each one with someone I wouldn't have met otherwise.\n\nIf you'd like to join in, here's my link: ${l}`,
  invite: (l) => `I'm meeting people over coffee through Kave, a community for professionals in Israel. It shows you why two people should meet, then you pick a café and go.\n\nHere's my link if you'd like to try it: ${l}`,
};
const WA = (l) => `Hey, I'm on Kave, a community that gets professionals across Israel out for coffee. I thought you'd like it: ${l}`;
const HEAD = { profile: "Share you're on Kave", booked: "Share your coffee", coffee: "Share this coffee", milestone: "Share the milestone", invite: "Invite someone" };
export default function ShareMoment({ code, moment = "invite", n = 0, open = false, title }) {
  const [origin] = useState(() => (typeof location === "undefined" ? "" : location.origin));
  const link = (ch) => `${origin}/s/${code}?src=${ch}&m=${moment}`;
  const [post, setPost] = useState(() => COPY[moment]("{link}", n));
  const [msg, setMsg] = useState("");
  const [sid, setSid] = useState(null);
  const [url, setUrl] = useState("");
  const [done, setDone] = useState(false);
  const say = (t) => { setMsg(t); setTimeout(() => setMsg(""), 4000); };
  const fill = (ch) => post.split("{link}").join(link(ch));
  const copyText = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
  async function linkedin() {
    setSid(await logShare("linkedin", moment)); setDone(false);
    const t = fill("linkedin"); await copyText(t);
    window.open("https://www.linkedin.com/feed/?shareActive=true&text=" + encodeURIComponent(t), "_blank", "noopener");
  }
  async function posted() { const ok = await confirmPosted(sid, url); if (ok) { setDone(true); setSid(null); setUrl(""); } else say("That isn't a LinkedIn post link."); }
  async function whatsapp() { await logShare("whatsapp", moment); window.open("https://wa.me/?text=" + encodeURIComponent(WA(link("whatsapp"))), "_blank", "noopener"); }
  async function copyLink() { await logShare("copy", moment); say((await copyText(link("copy"))) ? "Link copied." : "Couldn't copy."); }
  async function native() { await logShare("native", moment); try { await navigator.share({ text: fill("native") }); } catch {} }
  const card = `/api/share-card?code=${code}&m=${moment}${n ? "&n=" + n : ""}`;
  const body = (
    <div className="sharebox">
      {moment !== "invite" && <img className="sharecard" src={card} alt="Your Kave share card" width="1200" height="630" loading="lazy" />}
      <label>Your post<textarea rows={5} maxLength={900} value={post} onChange={(e) => setPost(e.target.value)} /></label>
      <div className="actions iconrow">
        <button type="button" className="primary" onClick={linkedin}><Icon n="linkedin" /> Post</button>
        <button type="button" onClick={whatsapp} aria-label="Share on WhatsApp" title="WhatsApp"><Icon n="whatsapp" /></button>
        <button type="button" onClick={copyLink} aria-label="Copy your link" title="Copy link"><Icon n="link" /></button>
        {typeof navigator !== "undefined" && navigator.share && <button type="button" onClick={native} aria-label="Share" title="Share"><Icon n="share" /></button>}
      </div>
      {sid && !done && <div className="why"><b>Did it go live?</b>
        <label>Post link (optional)<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="linkedin.com/posts/..." inputMode="url" /></label>
        <div className="actions"><button type="button" className="primary" onClick={posted}><Icon n="check" /> Yes</button><button type="button" onClick={() => setSid(null)}>Not now</button></div></div>}
      {done && <p className="why"><Icon n="check" /> Thanks.</p>}
      {msg && <p role="status"><b>{msg}</b></p>}
    </div>
  );
  return open ? <div className="card"><h2>{title || HEAD[moment]}</h2>{body}</div>
    : <details className="card shareopt"><summary><Icon n="share" /> <b>{title || HEAD[moment]}</b></summary>{body}</details>;
}
