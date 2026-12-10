import { redirect } from "next/navigation";

export default function LegacyEmailCheck() {
  redirect("/login/verify");
}
