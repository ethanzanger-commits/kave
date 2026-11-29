import { headers } from "next/headers";
export const metadata = { title: "Sign in · Kave", robots: { index: false } };
// The email links here, not straight to the one-time callback. Link scanners that pre-open emails never press the button.
export default async function Confirm({ searchParams }) {
  const u = (await searchParams)?.u || "";
  const host = (await headers()).get("x-forwarded-host") || (await headers()).get("host");
  let ok = false;
  try { const x = new URL(u); ok = x.host === host && x.pathname.startsWith("/api/auth/callback/"); } catch {}
  return (
    <main className="authpage">
      <a className="logo" href="/" style={{ textDecoration: "none", display: "block" }}>kave<span>.</span></a>
      {ok ? <>
        <h1>You're almost in</h1>
        <p className="lead">Tap below to finish signing in.</p>
        <a className="cta" href={u} rel="nofollow">Sign in to Kave</a>
      </> : <>
        <h1>That link isn't valid</h1>
        <p className="lead">Request a fresh one and we'll email it straight away.</p>
        <a className="cta" href="/login">Get a new link</a>
      </>}
    </main>
  );
}
