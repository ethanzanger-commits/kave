import { redirect } from "next/navigation";

export default function LegacyEmailConfirm() {
  redirect("/login?error=Verification");
}
