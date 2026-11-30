"use client";
import { useState, useTransition, useRef } from "react";
import { sendMessage } from "./actions";
import { Ico } from "./Icons";
export default function MsgForm({ id }) {
  const [err, setErr] = useState("");
  const [pending, go] = useTransition();
  const ref = useRef(null);
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setErr("");
    go(async () => {
      try {
        const r = await sendMessage(fd);
        if (r && r.ok === false) setErr(r.error || "Couldn't send. Try again.");
        else ref.current?.reset();
      } catch { setErr("Couldn't send. Refresh the page and try again."); }
    });
  };
  return (
    <form ref={ref} className="msg" onSubmit={submit}>
      <input type="hidden" name="id" value={id} />
      <input name="text" maxLength={500} placeholder="Say hi" aria-label="Message" required />
      <button className="primary icon" disabled={pending} aria-label="Send"><Ico n="send" /></button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}
