"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { respond } from "./actions";

export default function RespondForm({ id, proposedBy, me }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function submit(action) {
    setError("");
    setNotice("");
    const data = new FormData();
    data.set("id", id);
    data.set("a", action);
    startTransition(async () => {
      try {
        const result = await respond(data);
        if (!result?.ok) {
          setError(result?.error || "Couldn't update the coffee. Please try again.");
          return;
        }
        setNotice(action === "accept" ? "Coffee confirmed." : "Proposal withdrawn.");
        router.refresh();
      } catch {
        setError("Couldn't update the coffee. Please try again.");
      }
    });
  }

  const mine = proposedBy === me;
  return (
    <div>
      <div className="actions">
        {!mine && <button type="button" className="primary" disabled={pending} onClick={() => submit("accept")}>{pending ? "Updating…" : "Accept this time"}</button>}
        <button type="button" disabled={pending} onClick={() => submit("cancel")}>{pending ? "Updating…" : mine ? "Withdraw" : "Decline"}</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {notice && <p className="meta" role="status">{notice}</p>}
    </div>
  );
}
