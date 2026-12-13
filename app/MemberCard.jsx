"use client";

import { useEffect, useState } from "react";
import { swipe } from "./actions";
import { cityOf } from "@/lib/place";
import { short, isNewProfile } from "@/lib/leaders";
import Flair from "./Flair";
// Shared member card for Discover and People. Whole card opens the profile; the button is the one action.
// `reason` is a single real line (from reasons() or canHelp), never invented.
export function Photo({ u, name, size }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [u.image]);
  const src = u?.id ? `/api/photo/${u.id}` : "";
  return src && !failed
    ? <img src={src} alt={`Photo of ${name}`} loading="lazy" decoding="async" onError={() => setFailed(true)} {...(size ? { width: size, height: size } : {})} />
    : <div className="avatar" aria-label={`No photo available for ${name}`}>{(name || "?")[0]}</div>;
}
export default function MemberCard({ r, reason, win = {}, children, cta = "Ask for a coffee" }) {
  const name = short(r.u.name, r.u.email);
  const place = cityOf(r.p);
  const free = r.p.freeUntil && r.p.freeUntil > new Date();
  return (
    <li className="pcard">
      <div className="photo-frame"><Photo u={r.u} name={name} /></div>
      <div className="pcard-body">
        <h3><a href={"/member/" + r.p.userId}>{name}</a></h3>
        <p className="role">{[r.p.headline, r.p.company].filter(Boolean).join(" at ")}</p>
        <p className="place">{[place, r.p.industry].filter(Boolean).join(", ")}{free && <> · <b>Free this week</b></>}</p>
        <p className="chips"><Flair cats={win[r.p.userId]} isNew={isNewProfile(r.p)} /></p>
        {reason && <p className="reason">{reason}</p>}
        {children}
        <form action={swipe.bind(null, r.p.userId, true)}><button>{cta}</button></form>
      </div>
    </li>
  );
}
