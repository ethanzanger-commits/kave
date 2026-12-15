import { ImageResponse } from "next/og";
export const alt = "Kave: meet someone worth knowing, over coffee";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  const dot = <span style={{ color: "#e8590c" }}>.</span>;
  return new ImageResponse((
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#f5f0e4", color: "#101b33", position: "relative" }}>
      <div style={{ position: "absolute", right: -120, bottom: -170, width: 520, height: 520, borderRadius: 260, background: "#fbe5d3", display: "flex" }} />
      <div style={{ position: "absolute", right: 74, top: 105, width: 390, height: 390, display: "flex", borderRadius: 28, overflow: "hidden", border: "12px solid #fffaf2", background: "#ead9c7" }}>
        <svg width="366" height="366" viewBox="0 0 366 366">
          <circle cx="183" cy="183" r="174" fill="#ead9c7" />
          <path d="M145 83 C126 59 158 46 143 22 M193 83 C174 59 206 46 191 22 M241 83 C222 59 254 46 239 22" fill="none" stroke="#fffaf2" strokeWidth="9" strokeLinecap="round"/>
          <path d="M91 142 H254 V222 C254 273 221 306 173 306 H172 C124 306 91 273 91 222 Z" fill="#fffaf2" stroke="#704936" strokeWidth="8"/>
          <path d="M254 164 H276 C305 164 310 205 291 224 C282 233 269 236 254 236" fill="none" stroke="#704936" strokeWidth="13" strokeLinecap="round"/>
          <ellipse cx="173" cy="145" rx="81" ry="18" fill="#75452f"/>
          <path d="M128 144 C146 128 171 128 190 144 C207 159 224 157 237 143" fill="none" stroke="#d7a06b" strokeWidth="7" strokeLinecap="round"/>
          <path d="M76 317 C126 338 222 338 276 317" fill="none" stroke="#704936" strokeWidth="9" strokeLinecap="round"/>
        </svg>
      </div>
      <div style={{ display: "flex", fontSize: 54, fontWeight: 800 }}>kave{dot}</div>
      <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.05, maxWidth: 680, marginTop: 30 }}>Meet someone worth</div>
      <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.05, maxWidth: 680 }}>knowing, over coffee{dot}</div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 32, color: "#58617a", maxWidth: 680 }}>Professionals across Israel</div>
    </div>), size);
}
