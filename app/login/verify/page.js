import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { cleanEmail, sendMail } from "@/lib/mail";
import { copy } from "@/lib/emails";
import { createEmailOtpStore, requestEmailCode } from "@/lib/emailOtp";
import { client } from "@/db";
import SubmitButton from "../../SubmitButton";

export const metadata = { title: "Enter your code · Kave", robots: { index: false } };

async function verify(formData) {
  "use server";
  const email = cleanEmail((await cookies()).get("kave_e")?.value);
  const code = String(formData.get("code") || "");
  if (!email) redirect("/login");
  try {
    const result = await signIn("email-otp", { email, code, redirectTo: "/discover", redirect: false });
    const resultUrl = new URL(result, "http://localhost");
    const error = resultUrl.searchParams.get("error");
    if (error === "CredentialsSignin") {
      redirect("/login/verify?error=invalid");
    }
    if (error) redirect(`/login?error=${encodeURIComponent(error)}`);
    redirect(result);
  } catch (error) {
    if (error?.type === "CredentialsSignin") redirect("/login/verify?error=invalid");
    throw error;
  }
}

async function resend() {
  "use server";
  const email = cleanEmail((await cookies()).get("kave_e")?.value);
  if (!email) redirect("/login");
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
    if (!result.accepted) redirect("/login/verify?error=wait");
    if (!result.sent) redirect("/login/verify?error=mail");
  } catch (error) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    console.error("[auth] email code resend failed", error?.name || "Error");
    redirect("/login/verify?error=mail");
  }
  redirect("/login/verify?sent=1");
}

export default async function Verify({ searchParams }) {
  const email = cleanEmail((await cookies()).get("kave_e")?.value);
  if (!email) redirect("/login");
  const params = await searchParams;
  const invalid = params?.error === "invalid";
  const resent = params?.sent === "1";
  const deliveryFailed = params?.error === "mail";
  const rateLimited = params?.error === "wait";
  return (
    <main className="authpage">
      <a className="logo" href="/" style={{ textDecoration: "none", display: "block" }}>kave<span>.</span></a>
      <h1>Enter your code</h1>
      <p className="lead">If this email can receive Kave email, a six-digit code has been sent to <b>{email}</b>.</p>
      {invalid && <p className="alert" role="alert">That code is invalid, expired, or has already been used. Request a new code and try again.</p>}
      {deliveryFailed && <p className="alert" role="alert">Kave couldn't send the email. Please try again in a moment, or use Google or LinkedIn if available.</p>}
      {rateLimited && <p className="alert" role="alert">A code was requested recently. Please wait 10 minutes before requesting another.</p>}
      {resent && <p className="hint" role="status">If a new code was available, it has been sent. Codes can be requested once every 10 minutes.</p>}
      <form action={verify}>
        <label htmlFor="email-code">Six-digit code</label>
        <input id="email-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} autoFocus required />
        <SubmitButton className="primary" pending="Checking…">Verify and continue</SubmitButton>
      </form>
      <p className="hint">The code expires in 10 minutes and works once. Check spam or promotions if you don't see it.</p>
      <form action={resend} style={{ marginTop: "1rem" }}><SubmitButton pending="Sending…">Request a new code</SubmitButton></form>
      <p className="hint" style={{ marginTop: "1rem" }}><a href="/login">Use a different email</a></p>
    </main>
  );
}
