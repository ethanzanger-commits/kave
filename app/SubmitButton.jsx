"use client";
import { useFormStatus } from "react-dom";
// Submit button with a pending state, so a slow email send never looks like a dead button.
export default function SubmitButton({ children, pending = "Sending…", className }) {
  const { pending: p } = useFormStatus();
  return <button className={className} disabled={p} aria-busy={p}>{p ? pending : children}</button>;
}
