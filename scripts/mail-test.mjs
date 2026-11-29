// Sends one real test email using the same settings production uses. Run: node scripts/mail-test.mjs you@gmail.com
import nodemailer from "nodemailer";
const to = process.argv[2];
if (!to) { console.error("Usage: node scripts/mail-test.mjs <address>"); process.exit(2); }
const smtp = process.env.SMTP_HOST
  ? { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }
  : { host: "smtp.gmail.com", port: 465, secure: true, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } };
const from = process.env.SMTP_HOST ? (process.env.EMAIL_FROM || process.env.SMTP_USER) : `Kave <${process.env.GMAIL_USER}>`;
try {
  const t = nodemailer.createTransport(smtp);
  await t.verify();
  const info = await t.sendMail({ from, to, subject: "Kave pre-launch mail test", text: "If you can read this, Kave can send email. Check that it did not land in spam." });
  console.log("From:", from, "| accepted:", info.accepted.join(", ") || "none", "| rejected:", info.rejected.join(", ") || "none");
  if (!info.accepted.length) process.exit(1);
} catch (e) { console.error("MAIL TEST FAILED:", e.message); process.exit(1); }
