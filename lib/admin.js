import { isAdmin } from "@/lib/isAdmin";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
export async function requireAdmin() {
  const s = await auth();
  if (!s || !isAdmin(s.user.email)) redirect("/");
  return s;
}
