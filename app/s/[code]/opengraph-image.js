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
        <div style={{ position: "absolute", right: 80, top: 85, width: 390, height: 390, display: "flex", borderRadius: 28, overflow: "hidden", border: "12px solid #fffaf2", boxShadow: "0 18px 48px rgba(16,27,51,.16)" }}>
          <img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=85&fit=crop" alt="Coffee in a sunlit café" width="390" height="390" style={{ width: "390px", height: "390px", objectFit: "cover" }} />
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
