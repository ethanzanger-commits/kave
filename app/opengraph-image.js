import { ImageResponse } from "next/og";

export const alt = "I'm on Kave — meet interesting professionals across Israel over coffee";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const navy = "#172744";
  const espresso = "#30251f";
  const terracotta = "#c65b3d";
  const skyline = [
    { left: 0, width: 58, height: 122 },
    { left: 66, width: 76, height: 176 },
    { left: 150, width: 54, height: 142 },
    { left: 212, width: 82, height: 205 },
    { left: 302, width: 64, height: 154 },
    { left: 374, width: 88, height: 188 },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: "#f7f1e6",
          color: navy,
          padding: "66px 76px",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ position: "absolute", right: -90, top: -170, width: 440, height: 440, borderRadius: 220, background: "#f1dfcf", display: "flex" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 145, background: "#efe5d6", display: "flex" }} />

        <div style={{ width: "55%", display: "flex", flexDirection: "column", position: "relative", zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 48, fontWeight: 700, color: espresso }}>
            kave<span style={{ color: terracotta }}>.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 56, fontSize: 86, lineHeight: 1.04, fontWeight: 700, letterSpacing: -3 }}>
            <span>I'm on</span>
            <span>Kave<span style={{ color: terracotta }}>.</span></span>
          </div>
          <div style={{ display: "flex", width: 420, height: 5, borderRadius: 3, background: terracotta, marginTop: 34 }} />
          <div style={{ display: "flex", flexDirection: "column", marginTop: 24, fontFamily: "Arial, sans-serif", fontSize: 29, lineHeight: 1.35, color: "#78695d" }}>
            <span>Meet interesting professionals</span>
            <span>across Israel, over coffee.</span>
          </div>
        </div>

        <div style={{ width: "45%", display: "flex", position: "relative", alignItems: "flex-end", justifyContent: "center", zIndex: 1 }}>
          <div style={{ position: "absolute", right: -24, bottom: 145, width: 470, height: 215, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
            {skyline.map((building, index) => (
              <div key={index} style={{ width: building.width, height: building.height, background: "#b7a99a", opacity: 0.78, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 14 }}>
                <div style={{ width: "48%", height: 5, background: "#f7f1e6", opacity: 0.8, display: "flex" }} />
              </div>
            ))}
          </div>

          <div style={{ position: "absolute", bottom: 92, left: 36, width: 150, height: 150, borderRadius: 75, background: "#d8b49a", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 70, height: 88, borderRadius: "38px 38px 20px 20px", background: espresso, display: "flex", marginTop: 56 }} />
          </div>
          <div style={{ position: "absolute", bottom: 92, right: 28, width: 150, height: 150, borderRadius: 75, background: "#c98b69", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 70, height: 88, borderRadius: "38px 38px 20px 20px", background: navy, display: "flex", marginTop: 56 }} />
          </div>

          <div style={{ position: "absolute", bottom: 90, left: 115, right: 100, height: 20, borderRadius: 10, background: espresso, display: "flex" }} />
          <div style={{ position: "absolute", bottom: 110, left: 190, width: 92, height: 66, borderRadius: "10px 10px 18px 18px", background: "#fffaf2", border: "6px solid " + espresso, display: "flex" }} />
          <div style={{ position: "absolute", bottom: 124, left: 276, width: 25, height: 34, border: "6px solid " + espresso, borderLeft: "0px", borderRadius: "0 18px 18px 0", display: "flex" }} />
          <div style={{ position: "absolute", bottom: 183, left: 216, width: 12, height: 28, borderRadius: 8, background: terracotta, display: "flex" }} />
          <div style={{ position: "absolute", bottom: 188, left: 242, width: 12, height: 23, borderRadius: 8, background: terracotta, display: "flex" }} />
        </div>
      </div>
    ),
    { ...size }
  );
}
