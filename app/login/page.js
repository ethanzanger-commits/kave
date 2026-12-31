import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AuthForm from "../AuthForm";
export const metadata = { title: "Log in · Kave" };
const MSG = {
  invalid: "That email address doesn't look right. Check it and try again.",
  Verification: "Email sign-in links are no longer supported. Request a verification code instead.",
  CredentialsSignin: "That code is invalid, expired, or has already been used. Request a new code and try again.",
  AccessDenied: "We couldn't sign you in with that account. Try email instead.",
  OAuthAccountNotLinked: "That email is already registered another way. Use the email option below.",
  mail: "Kave couldn't send the sign-in email. Please try again in a moment, or use Google or LinkedIn if available.",
  wait: "A code was requested recently. Please wait 10 minutes before requesting another.",
};
export default async function Login({ searchParams }) {
  if ((await auth())?.user?.id) redirect("/discover");
  const e = (await searchParams)?.error;
  const msg = e ? (MSG[e] || "Something went wrong signing you in. Please try again.") : null;
  return (
    <main className="authpage">
      <a className="logo" href="/" style={{ textDecoration: "none", display: "block" }}>kave<span>.</span></a>
      <h1>Log in or join Kave</h1>
      <p className="lead">Enter your email and we'll send you a six-digit code. That's all it takes.</p>
      {msg && <p className="alert" role="alert">{msg}</p>}
      <AuthForm id="login-email" autoFocus />
      <p className="hint" style={{ marginTop: "1.5rem" }}><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/contact">Need help?</a></p>
    </main>
  );
}
