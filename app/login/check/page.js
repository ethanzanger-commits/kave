import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import SubmitButton from "../../SubmitButton";
export const metadata = { title: "Check your email · Kave" };
export default async function Check() {
  const email = (await cookies()).get("kave_e")?.value;
  const resend = async () => { "use server"; if (email) await signIn("nodemailer", { email, redirectTo: "/discover" }); else redirect("/login"); };
  return (
    <main className="authpage">
      <a className="logo" href="/" style={{ textDecoration: "none", display: "block" }}>kave<span>.</span></a>
      <h1>Check your email</h1>
      <p className="lead">{email ? <>We sent a sign-in link to <b>{email}</b>.</> : "We sent you a sign-in link."} Open it on this device and tap the button inside.</p>
      <p className="hint">It usually arrives within a minute. Look in spam or promotions if you don't see it. The link works once and lasts 24 hours.</p>
      <form action={resend} style={{ marginTop: "1.2rem" }}><SubmitButton pending="Sending…">Send it again</SubmitButton></form>
      <p className="hint" style={{ marginTop: "1rem" }}><a href="/login">Use a different email</a></p>
    </main>
  );
}
