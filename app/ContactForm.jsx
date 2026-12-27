"use client";
import { useState } from "react";
import { submitContact } from "./actions";
const TOPICS = ["Question", "Something isn't working", "Feedback or idea", "Report a member", "Partnership or press"];
export default function ContactForm({ name = "", email = "" }) {
  const [st, setSt] = useState("idle");
  const [error, setError] = useState("");
  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setSt("sending");
    setError("");
    try {
      const result = await submitContact({
        name: f.get("name"), email: f.get("email"), topic: f.get("topic"),
        message: f.get("message"), _gotcha: f.get("_gotcha"),
      });
      if (result?.ok) { setSt("done"); form.reset(); }
      else { setSt("error"); setError(result?.error || "Couldn't send your message."); }
    } catch {
      setSt("error");
      setError("Couldn't send your message. Please email kavechats@gmail.com directly.");
    }
  }
  if (st === "done") return <div className="card" role="status"><h2>Message sent</h2><p>Thanks. We read every message and reply within two working days.</p></div>;
  return (
    <form onSubmit={send} className="card">
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
      <label>Your name<input name="name" defaultValue={name} required maxLength={80} /></label>
      <label>Your email<input name="email" type="email" defaultValue={email} required maxLength={120} /></label>
      <label>What is this about?<select name="topic">{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label>Message<textarea name="message" required minLength={10} maxLength={2000} placeholder="Tell us what's on your mind" /></label>
      {st === "error" && <p className="why" role="alert">{error} <a href="mailto:kavechats@gmail.com">Email Kave support</a>.</p>}
      <button className="primary" disabled={st === "sending"}>{st === "sending" ? "Sending…" : "Send message"}</button>
    </form>
  );
}
