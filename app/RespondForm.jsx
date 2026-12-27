"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { respond } from "./actions";

export default function RespondForm({ id, canAccept, proposedByMe }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    // FormData(form) omits the clicked submit button. Include its name/value
    // so the server action can distinguish Accept from Decline/Withdraw.
    const submitter = e.nativeEvent?.submitter;
    if (submitter?.name) data.set(submitter.name, submitter.value);
    const action = String(data.get("a") || "");
    setError("");
    setDone("");
    startTransition(async () => {
      try {
        const result = await respond(data);
        if (!result?.ok) {
          setError(result?.error || "We couldn't update this coffee. Refresh and try again.");
          router.refresh();
          return;
        }
        setDone(action === "accept" ? "Coffee confirmed. Your meeting is booked." : proposedByMe ? "Your time suggestion was withdrawn." : "Time declined. You can suggest another.");
        router.refresh();
      } catch {
        setError("We couldn't update this coffee. Refresh and try again.");
        router.refresh();
      }
    });
  }
  return (
    <form onSubmit={submit}>
      <input type="hidden" name="id" value={id} />
      <div className="actions">
        {canAccept && <button name="a" value="accept" className="primary" disabled={pending}>{pending ? "Confirming…" : "Accept this time"}</button>}
        <button name="a" value="cancel" disabled={pending}>{pending ? "Updating…" : proposedByMe ? "Withdraw suggestion" : "Decline & suggest another time"}</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {done && <p className="meta" role="status">{done}</p>}
    </form>
  );
}
