"use client";
import { useState } from "react";

const suggestions = [
  "What should I prioritize to reach 250 members?",
  "How is onboarding performing?",
  "Which referral channels are working?",
  "How are coffee requests converting?",
  "What do we know about retention?",
];

export default function AdminAssistant() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  async function ask(value) {
    const prompt = String(value || question).trim();
    if (!prompt || loading) return;
    setMessages((old) => [...old, { role: "you", text: prompt }]);
    setQuestion("");
    setLoading(true);
    try {
      const response = await fetch("/api/admin/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: prompt }),
      });
      const data = await response.json();
      setMessages((old) => [...old, { role: "assistant", text: response.ok ? data.answer : data.error || "Something went wrong.", source: data.source }]);
    } catch {
      setMessages((old) => [...old, { role: "assistant", text: "I couldn't reach the reporting service. Please try again." }]);
    } finally { setLoading(false); }
  }
  return <section className="admin-section admin-assistant" aria-label="Ask Kave admin assistant">
    <div className="section-h"><div><p className="eyebrow">YOUR OPERATIONS COPILOT</p><h2>Ask Kave</h2></div><small>Free · Read-only · Live data</small></div>
    <p className="meta">Ask about growth, onboarding, referrals, retention or coffee activity. Answers are generated from Kave's reporting data, with no paid AI API and no ability to change member records.</p>
    <div className="admin-assistant-suggestions">{suggestions.map((s) => <button type="button" key={s} onClick={() => ask(s)} disabled={loading}>{s}</button>)}</div>
    {messages.length > 0 && <div className="admin-assistant-thread" aria-live="polite">{messages.map((m, i) => <article className={m.role === "you" ? "admin-assistant-user" : "admin-assistant-answer"} key={i}><b>{m.role === "you" ? "You" : "Kave"}</b><p>{m.text}</p>{m.source && <small>Data: {m.source}</small>}</article>)}{loading && <p className="meta">Checking Kave's data…</p>}</div>}
    <form className="admin-assistant-form" onSubmit={(e) => { e.preventDefault(); ask(); }}>
      <input aria-label="Ask a question about Kave" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question about Kave…" maxLength={500} />
      <button className="btn primary" type="submit" disabled={loading || !question.trim()}>{loading ? "Thinking…" : "Ask"}</button>
    </form>
  </section>;
}
