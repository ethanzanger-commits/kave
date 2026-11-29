import { signIn } from "@/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { trackAnon } from "@/lib/track";
import { cleanEmail } from "@/lib/mail";
import SubmitButton from "./SubmitButton";
// One sign-in form for new and returning members: email in, link out. No passwords, no separate "sign up" path.
// Returning members land on Discover; /discover sends anyone with an unfinished profile to /profile.
const go = (p) => async () => { "use server"; await trackAnon("signup_started", { method: p }); await signIn(p, { redirectTo: "/discover" }); };
async function sendLink(fd) {
  "use server";
  const email = cleanEmail(fd.get("email"));
  if (!email) redirect("/login?error=invalid");
  (await cookies()).set("kave_e", email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 3600, path: "/" });
  await trackAnon("signup_started", { method: "email" });
  await signIn("nodemailer", { email, redirectTo: "/discover" });
}
export default function AuthForm({ id = "email", cta = "Continue with email", defaultEmail = "", autoFocus = false, tone = "" }) {
  const hasOAuth = Boolean(process.env.AUTH_LINKEDIN_ID);
  const top = tone === "accent" ? "accent" : "primary"; // the single most prominent action
  return (
    <div className="auth" id={id === "email" ? "join" : undefined}>
      {process.env.AUTH_LINKEDIN_ID && <form action={go("linkedin")}><SubmitButton className={top} pending="Opening LinkedIn…">Continue with LinkedIn</SubmitButton></form>}
      {process.env.AUTH_GOOGLE_ID && <form action={go("google")}><SubmitButton pending="Opening Google…">Continue with Google</SubmitButton></form>}
      {(process.env.AUTH_LINKEDIN_ID || process.env.AUTH_GOOGLE_ID) && <p className="or"><span>or</span></p>}
      <form action={sendLink}>
        <label htmlFor={id}>Email</label>
        <input id={id} name="email" type="email" inputMode="email" placeholder="you@company.com" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck="false" defaultValue={defaultEmail} autoFocus={autoFocus} required />
        <SubmitButton className={hasOAuth ? undefined : top}>{cta}</SubmitButton>
        <p className="hint">No password. We email you a link. New or returning, it's the same step.</p>
      </form>
    </div>
  );
}
