import { ImageResponse } from "next/og";
import { who } from "@/lib/who";
import { ogFonts } from "@/lib/ogfonts";
// Personal share card for each sharing moment. Public data only: first name and headline, the same as the invite page.
const LINES = {
  profile: ["I'm on Kave.", "Meeting people worth knowing, over coffee."],
  booked: ["Another good conversation coming up.", "Booked through Kave."],
  coffee: ["I met someone through Kave.", "A good conversation with a new person."],
  milestone: ["", "Coffees through Kave, each with someone new."],
  invite: ["Let's grab coffee on Kave.", "Meet someone worth knowing."],
};
export async function GET(req) {
  const sp = new URL(req.url).searchParams, m = LINES[sp.get("m")] ? sp.get("m") : "profile";
  const n = Math.max(0, Math.min(999, parseInt(sp.get("n") || "0", 10) || 0));
  const r = await who(sp.get("code") || "");
  const head = m === "milestone" && n ? `${n} ${n === 1 ? "coffee" : "coffees"}` : LINES[m][0];
  const sub = m === "milestone" ? "Each one with someone new." : LINES[m][1];
  const dot = <span style={{ color: "#e8590c" }}>.</span>;
  return new ImageResponse((
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#f5f0e4", color: "#101b33", fontFamily: "Instrument Sans", position: "relative" }}>
      <div style={{ position: "absolute", right: -140, bottom: -180, width: 520, height: 520, borderRadius: 260, background: "#fbe5d3", display: "flex" }} />
      <div style={{ display: "flex", fontSize: 46, fontFamily: "Young Serif" }}>kave{dot}</div>
      <div style={{ position: "absolute", right: 82, top: 120, width: 330, height: 330, display: "flex", borderRadius: 28, overflow: "hidden", border: "10px solid #fffaf2", background: "#ead9c7" }}>
        <svg width="310" height="310" viewBox="0 0 366 366">
          <circle cx="183" cy="183" r="174" fill="#ead9c7" />
          <path d="M145 83 C126 59 158 46 143 22 M193 83 C174 59 206 46 191 22 M241 83 C222 59 254 46 239 22" fill="none" stroke="#fffaf2" strokeWidth="9" strokeLinecap="round"/>
          <path d="M91 142 H254 V222 C254 273 221 306 173 306 H172 C124 306 91 273 91 222 Z" fill="#fffaf2" stroke="#704936" strokeWidth="8"/>
          <path d="M254 164 H276 C305 164 310 205 291 224 C282 233 269 236 254 236" fill="none" stroke="#704936" strokeWidth="13" strokeLinecap="round"/>
          <ellipse cx="173" cy="145" rx="81" ry="18" fill="#75452f"/>
          <path d="M128 144 C146 128 171 128 190 144 C207 159 224 157 237 143" fill="none" stroke="#d7a06b" strokeWidth="7" strokeLinecap="round"/>
          <path d="M76 317 C126 338 222 338 276 317" fill="none" stroke="#704936" strokeWidth="9" strokeLinecap="round"/>
        </svg>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 72, lineHeight: 1.08, fontFamily: "Young Serif", maxWidth: 650 }}>{head}</div>
        <div style={{ display: "flex", fontSize: 30, marginTop: 24, color: "#58617a", maxWidth: 650 }}>{sub}</div>
      </div>
      <div style={{ display: "flex", fontSize: 32, fontWeight: 600 }}>{r ? `${r.first}${r.headline ? " · " + r.headline : ""}` : "Kave · across Israel"}</div>
    </div>
  ), { width: 1200, height: 630, fonts: await ogFonts() });
}
