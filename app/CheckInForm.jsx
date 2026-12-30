"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function CheckInForm({ id, checkIn }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const submitter = e.nativeEvent?.submitter;
    const data = new FormData(form);
    if (submitter?.name) data.set(submitter.name, submitter.value);
    const met = data.get("met");
    setError("");
    setDone("");
    startTransition(async () => {
      try {
        const result = await checkIn(data);
        if (!result?.ok) {
          setError(result?.error || "We couldn't save your check-in. Refresh and try again.");
          router.refresh();
          return;
        }
        setDone(met === "yes" ? "Coffee marked as happened. You're all set." : "Thanks for letting us know.");
        router.refresh();
      } catch {
        setError("We couldn't save your check-in. Please refresh and try again.");
        router.refresh();
      }
    });
  }
  return (
    <form onSubmit={submit}>
      <input type="hidden" name="id" value={id} />
      <div className="actions">
        <button name="met" value="yes" className="primary" disabled={pending}>{pending ? "Saving…" : "Yes, we met"}</button>
        <button name="met" value="no" disabled={pending}>{pending ? "Saving…" : "It didn't happen"}</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {done && <p className="meta" role="status">{done}</p>}
    </form>
  );
}
