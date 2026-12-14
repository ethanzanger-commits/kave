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
      <div style={{ position: "absolute", right: 78, top: 90, width: 360, height: 360, display: "flex", borderRadius: 26, overflow: "hidden", border: "10px solid #fffdf7" }}>
        <img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=85&fit=crop" alt="Coffee in a sunlit café" width="360" height="360" style={{ width: "360px", height: "360px", objectFit: "cover" }} />
      </div>
      <div style={{ display: "flex", fontSize: 46, fontFamily: "Young Serif" }}>kave{dot}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 72, lineHeight: 1.08, fontFamily: "Young Serif", maxWidth: 650 }}>{head}</div>
        <div style={{ display: "flex", fontSize: 30, marginTop: 24, color: "#58617a", maxWidth: 650 }}>{sub}</div>
      </div>
      <div style={{ display: "flex", fontSize: 32, fontWeight: 600 }}>{r ? `${r.first}${r.headline ? " · " + r.headline : ""}` : "Kave · across Israel"}</div>
    </div>
  ), { width: 1200, height: 630, fonts: await ogFonts() });
}
