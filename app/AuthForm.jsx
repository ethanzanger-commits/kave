import { signIn } from "@/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { trackAnon } from "@/lib/track";
import { cleanEmail, sendMail } from "@/lib/mail";
import { copy } from "@/lib/emails";
import { createEmailOtpStore, requestEmailCode } from "@/lib/emailOtp";
import { client } from "@/db";
import SubmitButton from "./SubmitButton";
// One sign-in form for new and returning members: email in, code out. No passwords or separate sign-up path.
// Returning members land on Discover; /discover sends anyone with an unfinished profile to /profile.
const go = (p) => async () => { "use server"; await trackAnon("signup_started", { method: p }); await signIn(p, { redirectTo: "/discover" }); };
async function sendCode(fd) {
  "use server";
  const email = cleanEmail(fd.get("email"));
  if (!email) redirect("/login?error=invalid");
  (await cookies()).set("kave_e", email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 3600, path: "/" });
  await trackAnon("signup_started", { method: "email" });
  try {
    const result = await requestEmailCode({
      email,
      secret: process.env.AUTH_SECRET,
      store: createEmailOtpStore(client),
      send: async (code) => {
        const [subject, text] = copy("signinCode", { code });
        return sendMail(email, subject, text);
      },
    });
    if (!result.accepted) redirect("/login?error=wait");
    if (!result.sent) redirect("/login?error=mail");
  } catch (error) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    console.error("[auth] email code request failed", error?.name || "Error");
    redirect("/login?error=mail");
  }
  redirect("/login/verify");
}
export default function AuthForm({ id = "email", cta = "Continue with email", defaultEmail = "", autoFocus = false, tone = "" }) {
  const hasOAuth = Boolean(process.env.AUTH_LINKEDIN_ID);
  const top = tone === "accent" ? "accent" : "primary"; // the single most prominent action
  return (
    <div className="auth" id={id === "email" ? "join" : undefined}>
      {process.env.AUTH_LINKEDIN_ID && <form action={go("linkedin")}><SubmitButton className={top} pending="Opening LinkedIn…">Continue with LinkedIn</SubmitButton></form>}
      {process.env.AUTH_GOOGLE_ID && <form action={go("google")}><SubmitButton pending="Opening Google…">Continue with Google</SubmitButton></form>}
      {(process.env.AUTH_LINKEDIN_ID || process.env.AUTH_GOOGLE_ID) && <p className="or"><span>or</span></p>}
      <form action={sendCode}>
        <label htmlFor={id}>Email</label>
        <input id={id} name="email" type="email" inputMode="email" placeholder="you@company.com" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck="false" defaultValue={defaultEmail} autoFocus={autoFocus} required />
        <SubmitButton className={hasOAuth ? undefined : top}>{cta}</SubmitButton>
        <p className="hint">No password. We email you a six-digit code. New or returning, it's the same step.</p>
      </form>
    </div>
  );
}
