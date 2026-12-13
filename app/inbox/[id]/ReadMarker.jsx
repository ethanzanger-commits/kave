"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markMessagesRead } from "../../actions";
export default function ReadMarker({ id }) {
  const router = useRouter();
  useEffect(() => {
    let live = true;
    markMessagesRead(id).then((result) => {
      if (live && result?.ok) router.refresh();
    }).catch((error) => {
      console.error("[inbox] unable to mark conversation read", error);
    });
    return () => { live = false; };
  }, [id, router]);
  return null;
}
