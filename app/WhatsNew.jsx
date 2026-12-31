"use client";

import { useEffect, useState } from "react";
import { acknowledgeWhatsNew, hasAcknowledgedWhatsNew } from "./actions";

const RELEASE_KEY = "kave-whats-new-3.0-dec-31";

export default function WhatsNew({ userId }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    async function check() {
      try {
        const seen = await hasAcknowledgedWhatsNew();
        let seenOnThisDevice = false;
        try {
          seenOnThisDevice = window.localStorage.getItem(RELEASE_KEY + ":" + userId) === "read";
        } catch {}
        if (active) setOpen(!seen && !seenOnThisDevice);
      } catch {
        try {
          if (active) setOpen(window.localStorage.getItem(RELEASE_KEY + ":" + userId) !== "read");
        } catch {
          if (active) setOpen(true);
        }
      }
    }
    check();
    return () => { active = false; };
  }, [userId]);

  async function confirmRead() {
    if (!userId || saving) return;
    setSaving(true);
    try {
      const result = await acknowledgeWhatsNew();
      if (!result?.ok) {
        try { window.localStorage.setItem(RELEASE_KEY + ":" + userId, "read"); } catch {}
      }
      setOpen(false);
    } catch {
      try { window.localStorage.setItem(RELEASE_KEY + ":" + userId, "read"); } catch {}
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div role="presentation" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(30, 25, 20, .56)", display: "grid", placeItems: "center", padding: "16px", boxSizing: "border-box" }}>
      <section role="dialog" aria-modal="true" aria-labelledby="kave-whats-new-title" aria-describedby="kave-whats-new-intro" style={{ width: "min(100%, 560px)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", boxSizing: "border-box", background: "#fbf7ef", color: "#29251f", borderRadius: "22px", padding: "clamp(18px, 4vw, 32px)", boxShadow: "0 24px 80px rgba(0,0,0,.24)" }}>
        <p style={{ margin: "0 0 10px", color: "#9a6249", fontSize: "11px", fontWeight: 700, letterSpacing: ".14em" }}>A NOTE FROM KAVE</p>
        <h2 id="kave-whats-new-title" style={{ margin: "0 0 10px", fontFamily: "Young Serif, Georgia, serif", fontSize: "clamp(27px, 5vw, 36px)", lineHeight: 1.12, fontWeight: 400 }}>A few new things to know.</h2>
        <p id="kave-whats-new-intro" style={{ margin: "0 0 22px", color: "#625b51", lineHeight: 1.6 }}>We’ve refreshed Kave. Before you jump back in, here’s a quick guide to what’s new and what’s worth checking on your profile.</p>

        <div style={{ borderTop: "1px solid #e5ddd0", paddingTop: "18px", marginTop: "16px" }}>
          <h3 style={{ margin: "0 0 9px", fontSize: "16px" }}>What’s new</h3>
          <ul style={{ margin: 0, paddingLeft: "20px", color: "#514b43", lineHeight: 1.65 }}>
            <li>Discover and connect with professionals across Israel.</li>
            <li>Coordinate coffee plans and keep track of confirmed and completed coffees.</li>
            <li>Keep conversations and community updates in one place.</li>
            <li>Share your profile and invite people into the Kave community.</li>
          </ul>
        </div>

        <div style={{ borderTop: "1px solid #e5ddd0", paddingTop: "18px", marginTop: "18px" }}>
          <h3 style={{ margin: "0 0 9px", fontSize: "16px" }}>A quick check on your end</h3>
          <ul style={{ margin: 0, paddingLeft: "20px", color: "#514b43", lineHeight: 1.65 }}>
            <li>Make sure your photo, headline, company and city are up to date.</li>
            <li>Review your availability and what you’re hoping to get out of Kave.</li>
            <li>Check your existing coffees and update their status where needed. Mark a coffee as happened only if you’ve actually met.</li>
          </ul>
        </div>

        <button type="button" onClick={confirmRead} disabled={saving} style={{ width: "100%", marginTop: "26px", border: 0, borderRadius: "999px", padding: "15px 20px", background: "#263b4a", color: "#fff", font: "600 15px Instrument Sans, Arial, sans-serif", cursor: saving ? "wait" : "pointer", opacity: saving ? .7 : 1 }}>{saving ? "Saving…" : "I’ve read this — let’s go"}</button>
        <p style={{ margin: "12px 0 0", textAlign: "center", color: "#81786d", fontSize: "12px" }}>We’ll save your confirmation to your Kave account. If account sync is unavailable, this browser will remember it on this device.</p>
      </section>
    </div>
  );
}
