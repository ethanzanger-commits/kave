"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markMessagesRead } from "../../actions";
export default function ReadMarker({ id }) {
  const router = useRouter();
  useEffect(() => {
    let live = true;
    markMessagesRead(id).then(() => { if (live) router.refresh(); }).catch(() => {});
    return () => { live = false; };
  }, [id, router]);
  return null;
}
