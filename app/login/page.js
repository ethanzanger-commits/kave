import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AuthForm from "../AuthForm";
export const metadata = { title: "Log in · Kave" };
const MSG = {
  invalid: "That email address doesn't look right. Check it and try again.",
  EmailSignin: "We couldn't send the email. Check the address and try again in a minute.",
  Verification: "That link has expired or was already used. Enter your email to get a new one.",
  AccessDenied: "We couldn't sign you in with that account. Try email instead.",
  OAuthAccountNotLinked: "That email is already registered another way. Use the email option below.",
};
export default async function Login({ searchParams }) {
  if ((await auth())?.user?.id) redirect("/discover");
  const e = (await searchParams)?.error;
  const msg = e ? (MSG[e] || "Something went wrong signing you in. Please try again.") : null;
  return (
    <main className="authpage">
      <a className="logo" href="/" style={{ textDecoration: "none", display: "block" }}>kave<span>.</span></a>
      <h1>Log in or join Kave</h1>
      <p className="lead">Enter your email and we'll send you a link. That's all it takes.</p>
      {msg && <p className="alert" role="alert">{msg}</p>}
      <AuthForm id="login-email" autoFocus />
      <p className="hint" style={{ marginTop: "1.5rem" }}><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/contact">Need help?</a></p>
    </main>
  );
}
