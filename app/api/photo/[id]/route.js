import { client } from "@/db";
import { photoResponse } from "@/lib/photo";
// Serves a member's photo only if they opted in to showing it on the homepage.
export async function GET(req, { params }) {
  const { id } = await params;
  const [r] = await client`select u.image from profile p join "user" u on u.id = p."userId" where p."userId" = ${id} and p."showOnHome" and p."ageOk" and u.image is not null`;
  if (!r) return new Response("Not found", { status: 404 });
  return photoResponse(r.image);
}
