import { ImageResponse } from "next/og";
export const alt = "Kave: meet someone worth knowing, over coffee";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  const dot = <span style={{ color: "#e8590c" }}>.</span>;
  return new ImageResponse((
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#f5f0e4", color: "#101b33", position: "relative" }}>
      <div style={{ position: "absolute", right: -120, bottom: -170, width: 520, height: 520, borderRadius: 260, background: "#fbe5d3", display: "flex" }} />
      <div style={{ position: "absolute", right: 74, top: 105, width: 390, height: 390, display: "flex", borderRadius: 28, overflow: "hidden", border: "12px solid #fffaf2" }}>
        <img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=85&fit=crop" alt="Coffee in a sunlit café" width="390" height="390" style={{ width: "390px", height: "390px", objectFit: "cover" }} />
      </div>
      <div style={{ display: "flex", fontSize: 54, fontWeight: 800 }}>kave{dot}</div>
      <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.05, maxWidth: 680, marginTop: 30 }}>Meet someone worth</div>
      <div style={{ display: "flex", fontSize: 68, fontWeight: 800, lineHeight: 1.05, maxWidth: 680 }}>knowing, over coffee{dot}</div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 32, color: "#58617a", maxWidth: 680 }}>Professionals across Israel</div>
    </div>), size);
}
