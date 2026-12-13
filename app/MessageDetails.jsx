"use client";

import { useEffect, useState, useTransition } from "react";
import { markMessagesRead } from "./actions";

export default function MessageDetails({ id, count = 0, children }) {
  const [marked, setMarked] = useState(false);
  const [pending, startTransition] = useTransition();
  useEffect(() => setMarked(false), [count]);

  function handleToggle(event) {
    if (!event.currentTarget.open || marked || pending) return;
    setMarked(true);
    startTransition(async () => {
      const result = await markMessagesRead(id);
      if (!result?.ok) setMarked(false);
    });
  }

  return (
    <details onToggle={handleToggle} aria-busy={pending}>
      {children}
    </details>
  );
}
