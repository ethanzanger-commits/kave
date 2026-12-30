"use client";

import { useEffect, useState } from "react";
import SafePhoto from "../SafePhoto";
import { short } from "@/lib/leaders";

export default function WelcomeFaces({ profiles }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const count = profiles.length;
  const member = profiles[index];

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  if (!member) return null;
  const change = (next) => setIndex((next + count) % count);

  return (
    <section
      className="welcome-faces"
      aria-label="Meet real Kave members"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="welcome-faces-heading">
        <p className="eyebrow">REAL PEOPLE. REAL CONNECTIONS.</p>
        <h2>You're joining a community.</h2>
        <p className="meta">Meet some of the professionals already on Kave.</p>
      </div>
      <div className="welcome-face">
        <div className="welcome-face-photo">
          <SafePhoto
            src={"/api/photo/" + member.id}
            name={short(member.name, member.email)}
            width={320}
            height={360}
          />
        </div>
        <div className="welcome-face-copy" aria-live="polite">
          <b>{short(member.name, member.email)}</b>
          <span>{member.headline}</span>
        </div>
      </div>
      {count > 1 && (
        <div className="welcome-face-controls" aria-label="Member rotation controls">
          <button type="button" onClick={() => change(index - 1)} aria-label="Previous member">‹</button>
          <span>{index + 1} / {count}</span>
          <button type="button" onClick={() => change(index + 1)} aria-label="Next member">›</button>
        </div>
      )}
    </section>
  );
}
