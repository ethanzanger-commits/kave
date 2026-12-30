import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
export const metadata = { metadataBase: new URL(process.env.APP_URL || "https://kavechats.com"), icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" }, title: "Kave: meet someone worth knowing, over coffee", description: "Kave introduces professionals across Israel to people worth meeting, one coffee at a time.", openGraph: { title: "Kave: meet someone worth knowing, over coffee", description: "Professionals across Israel, one good coffee at a time.", type: "website", images: [{ url: "/Analysis%20output%202.png", width: 1664, height: 1024, alt: "I’m on Kave — meeting interesting people across Israel, over coffee." }] }, twitter: { card: "summary_large_image", title: "Kave: meet someone worth knowing, over coffee", description: "Professionals across Israel, one good coffee at a time.", images: ["/Analysis%20output%202.png"] } };
export const viewport = { themeColor: "#f7f1e6", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}<Analytics /></body>
    </html>
  );
}
