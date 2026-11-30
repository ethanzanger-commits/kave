"use client";
export default function GlobalError() {
  return <html lang="en"><body style={{ fontFamily: "system-ui", padding: "2rem", background: "#f5f0e4" }}><h1>Something went wrong</h1><p><button onClick={() => window.location.reload()}>Reload</button></p></body></html>;
}
