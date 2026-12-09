"use client";
import { useEffect, useState } from "react";
import { logShare, confirmPosted } from "./actions";
import Icon from "./Icon";
import { linkedinShareUrl, referralLink, replaceReferralLink, SHARE_LINK_TOKEN, shareDraft, whatsappShareUrl } from "@/lib/shareLinks";
// One sharing component for every moment: after profile, after booking, after a coffee, at milestones and on the invite page.
// Sharing is always optional. LinkedIn can't tell us a post went live, so we record "started" on tap and "published" only when the member says so.
const HEAD = { profile: "Share you're on Kave", booked: "Share your coffee", coffee: "Share this coffee", milestone: "Share the milestone", invite: "Invite someone" };
export default function ShareMoment({ code, moment = "invite", n = 0, open = false, title }) {
  const [origin, setOrigin] = useState("");
  const [post, setPost] = useState("");
  const [msg, setMsg] = useState("");
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [sid, setSid] = useState(null);
  const [url, setUrl] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    setOrigin(window.location.origin);
    setPost(shareDraft(moment, SHARE_LINK_TOKEN, n));
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, [code, moment, n]);
  const say = (t) => { setMsg(t); setTimeout(() => setMsg(""), 4000); };
  const link = (ch) => referralLink(origin || (typeof window === "undefined" ? "" : window.location.origin), code, ch, moment);
  const copyText = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
  const template = post || shareDraft(moment, SHARE_LINK_TOKEN, n);
  const displayedPost = origin ? replaceReferralLink(template, link("linkedin")) : "";
  function linkedin() {
    const text = replaceReferralLink(template, link("linkedin"));
    window.open(linkedinShareUrl(text), "_blank", "noopener,noreferrer");
    setSid(null); setDone(false);
    void copyText(text).then((copied) => { if (!copied) say("Couldn't copy the post text."); });
    void logShare("linkedin", moment).then(setSid).catch(() => setSid(null));
  }
  async function posted() { const ok = await confirmPosted(sid, url); if (ok) { setDone(true); setSid(null); setUrl(""); } else say("That isn't a LinkedIn post link."); }
  function whatsapp() {
    window.open(whatsappShareUrl(link("whatsapp")), "_blank", "noopener,noreferrer");
    void logShare("whatsapp", moment).catch(() => {});
  }
  function copyLink() {
    const copied = copyText(link("copy"));
    void logShare("copy", moment).catch(() => {});
    void copied.then((ok) => say(ok ? "Link copied." : "Couldn't copy."));
  }
  function native() {
    const text = replaceReferralLink(template, link("native"));
    let sharing;
    try { sharing = navigator.share({ text }); }
    catch { say("Couldn't open the share sheet."); }
    void logShare("native", moment).catch(() => {});
    if (sharing) void sharing.catch((err) => { if (err?.name !== "AbortError") say("Couldn't open the share sheet."); });
  }
  const card = `/api/share-card?code=${code}&m=${moment}${n ? "&n=" + n : ""}`;
  const body = (
    <div className="sharebox">
      {moment !== "invite" && <img className="sharecard" src={card} alt="Your Kave share card" width="1200" height="630" loading="lazy" />}
      <label>Your post<textarea rows={5} maxLength={900} value={displayedPost} placeholder={origin ? "" : "Preparing your referral link…"} disabled={!origin} onChange={(e) => setPost(e.target.value.split(link("linkedin")).join(SHARE_LINK_TOKEN))} /></label>
      <div className="actions iconrow">
        <button type="button" className="primary" onClick={linkedin}><Icon n="linkedin" /> Post</button>
        <button type="button" onClick={whatsapp} aria-label="Share on WhatsApp" title="WhatsApp"><Icon n="whatsapp" /></button>
        <button type="button" onClick={copyLink} aria-label="Copy your link" title="Copy link"><Icon n="link" /></button>
        {canNativeShare && <button type="button" onClick={native} aria-label="Share" title="Share"><Icon n="share" /></button>}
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
