"use client";

import { useState } from "react";

export default function SafePhoto({ src, name, width, height, className = "" }) {
  const [failed, setFailed] = useState(false);
  return src && !failed
    ? <img src={src} alt={name ? `Photo of ${name}` : ""} width={width} height={height} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={className} />
    : <div className={`avatar ${className}`} role="img" aria-label={name ? `No photo available for ${name}` : "Photo unavailable"}>{(name || "?")[0]}</div>;
}
