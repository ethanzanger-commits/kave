import nodemailer from "nodemailer";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// Turns plain text into the branded HTML email. "LABEL IN CAPS: https://..." on its own becomes a button.
export function toHtml(text) {
  const blocks = String(text).split(/\n{2,}/).map((b) => {
    const m = b.trim().match(/^([A-Z][A-Z' \-]{3,}):\s*(https?:\/\/\S+)$/);
    if (m) return `<p style="margin:24px 0"><a href="${esc(m[2])}" style="background:#101b33;color:#ffffff;text-decoration:none;padding:14px 24px;border-radius:8px;font-weight:600;display:inline-block">${esc(m[1][0] + m[1].slice(1).toLowerCase())}</a></p>`;
    return `<p style="margin:0 0 16px;line-height:1.6">${esc(b.trim()).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#101b33">$1</a>')}</p>`;
  }).join("");
  return `<!doctype html><html><body style="margin:0;background:#f5f0e4;font-family:Inter,Arial,sans-serif;color:#101b33"><div style="max-width:520px;margin:0 auto;padding:32px 20px"><div style="font:700 24px Georgia,serif;margin-bottom:24px">kave<span style="color:#e8590c">.</span></div><div style="background:#ffffff;border:1px solid #d8d0bd;border-radius:12px;padding:28px">${blocks}</div><p style="color:#58617a;font-size:12px;line-height:1.5;margin:20px 4px">Kave introduces professionals across Israel over coffee. You are receiving this because you have a Kave account or asked for a sign-in link.</p></div></body></html>`;
}

// Provider: Gmail by default. Set MAIL_PROVIDER=resend (with RESEND_API_KEY) to switch to Resend once the domain is verified.
// SMTP_* (Brevo etc.) is used instead of Gmail if set. Gmail only sends as the authenticated account, so the sender is always GMAIL_USER there.
const useResend = () => process.env.MAIL_PROVIDER === "resend" && !!process.env.RESEND_API_KEY;
export const fromAddress = () => useResend()
  ? (process.env.EMAIL_FROM || "Kave <hello@kavechats.com>")
  : process.env.SMTP_HOST ? (process.env.EMAIL_FROM || process.env.SMTP_USER) : `Kave <${process.env.GMAIL_USER}>`;

const smtp = () => (process.env.SMTP_HOST
  ? { ok: process.env.SMTP_USER && process.env.SMTP_PASS, t: { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } }
  : { ok: process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD, t: { host: "smtp.gmail.com", port: 465, secure: true, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } } });

// Clean an address before sending: trim, lowercase, reject anything that cannot be delivered.
// Sending to malformed or placeholder addresses is a common source of bounces and hurts sender reputation.
export function cleanEmail(v) {
  const e = String(v || "").trim().toLowerCase();
  if (!/^[^\s@,;<>()]+@[^\s@,;<>()]+\.[a-z]{2,}$/.test(e) || e.length > 254) return null;
  if (/@(example\.(com|org|net)|test\.com|invalid|localhost)$/.test(e) || e.startsWith("demo-")) return null;
  return e;
}
const mask = (e) => String(e).replace(/^(.).*(@.*)$/, "$1***$2");
export const lastMailError = { v: "" };

// opts.unsub: an https unsubscribe URL, added as a List-Unsubscribe header (use it on every non-transactional email).
export async function sendMail(to, subject, text, opts = {}) {
  const addr = cleanEmail(to);
  if (!addr) { if (to) console.error("[mail] skipped invalid address", mask(to)); return false; }
  const from = fromAddress();
  const headers = opts.unsub ? { "List-Unsubscribe": `<${opts.unsub}>` } : undefined;
  const html = toHtml(text), replyTo = opts.replyTo || process.env.REPLY_TO || undefined;
  try {
    if (useResend()) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [addr], subject, text, html, ...(replyTo ? { reply_to: replyTo } : {}), ...(headers ? { headers } : {}) }),
      });
      if (!r.ok) { lastMailError.v = `resend ${r.status} ${(await r.text()).slice(0, 300)}`; console.error("[mail] failed", mask(addr), lastMailError.v); return false; }
      return true;
    }
    const c = smtp();
    if (!c.ok) { lastMailError.v = "no mail provider configured"; console.error("[mail] no provider configured (set RESEND_API_KEY, SMTP_* or GMAIL_*)"); return false; }
    await nodemailer.createTransport(c.t).sendMail({ from, replyTo, to: addr, subject, text, html, headers });
    return true;
  } catch (e) {
    lastMailError.v = String(e?.message || e).slice(0, 300);
    console.error("[mail] failed", mask(addr), lastMailError.v);
    return false;
  }
}
