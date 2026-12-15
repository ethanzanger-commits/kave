import { notFound } from "next/navigation";
import { who } from "@/lib/who";
export async function generateMetadata({ params }) {
  const { code } = await params;
  const r = await who(code);
  const title = `${r?.first || "A friend"} invited you to Kave`;
  const description = "Kave introduces professionals across Israel to people worth meeting, one coffee at a time.";
  const base = process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://www.kavechats.com");
  const image = new URL(`/s/${encodeURIComponent(code)}/opengraph-image`, base).toString();
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: [{ url: image, width: 1200, height: 630, alt: "Kave invitation" }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
export default async function Share({ params, searchParams }) {
  const { code } = await params; const r = await who(code); if (!r) notFound();
  const sp = (await searchParams) || {};
  const qs = new URLSearchParams({ ref: code, ...(sp.src ? { src: String(sp.src) } : {}), ...(sp.m ? { m: String(sp.m) } : {}) }).toString();
  return (
    <main>
      <p className="logo">kave<span>.</span></p>
      <h1>Let's grab coffee on Kave</h1>
      <p className="lead">{r.first}{r.headline ? `, ${r.headline},` : ""} is on Kave, a community that introduces professionals across Israel to people worth meeting, one coffee at a time.</p>
      <a className="cta" href={"/join?" + qs}>Join {r.first} on Kave</a>
      <p><a href="/how-to">How it works</a></p>
    </main>
  );
}
