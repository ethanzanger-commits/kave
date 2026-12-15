import { ImageResponse } from "next/og";
import { who } from "@/lib/who";
import { ogFonts } from "@/lib/ogfonts";
export const alt = "Let's grab coffee on kave";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default async function Image({ params }) {
  const r = await who((await params).code);
  const sub = r ? `${r.first}${r.headline ? " · " + r.headline : ""}` : "Meet someone worth knowing";
  const dot = <span style={{ color: "#e8590c" }}>.</span>;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#f5f0e4", color: "#101b33", position: "relative", fontFamily: "Instrument Sans" }}>
        <div style={{ position: "absolute", right: -120, bottom: -170, width: 520, height: 520, borderRadius: 260, background: "#fbe5d3", display: "flex" }} />
        <div style={{ position: "absolute", right: 80, top: 85, width: 390, height: 390, display: "flex", borderRadius: 28, overflow: "hidden", border: "12px solid #fffaf2", background: "#ead9c7", boxShadow: "0 18px 48px rgba(16,27,51,.16)" }}>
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
        <div style={{ display: "flex", fontSize: 44, fontWeight: 400, fontFamily: "Young Serif" }}>kave{dot}</div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 400, fontFamily: "Young Serif", lineHeight: 1.05, maxWidth: 690, marginTop: 30 }}>Let's grab coffee</div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 400, fontFamily: "Young Serif", lineHeight: 1.05, maxWidth: 690 }}>on kave{dot}</div>
        <div style={{ display: "flex", fontSize: 38, marginTop: 40, color: "#58617a" }}>{sub}</div>
        <div style={{ display: "flex", marginTop: 30, background: "#fbe5d3", borderRadius: 999, padding: "14px 30px", fontSize: 32, alignSelf: "flex-start" }}>Coffee with people worth knowing · across Israel</div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
