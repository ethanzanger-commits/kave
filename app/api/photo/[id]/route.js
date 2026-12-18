import { auth } from "@/auth";
import { client } from "@/db";
import { photoResponse } from "@/lib/photo";

// Homepage photos require opt-in. Signed-in Kave members can see photos
// belonging to eligible member profiles, without embedding large data URLs
// in every server-rendered page.
export async function GET(req, { params }) {
  const { id } = await params;
  const session = await auth();
  const isMember = Boolean(session?.user?.id);
  const selfId = session?.user?.id || null;
  const [r] = await client`select u.image
    from profile p
    join "user" u on u.id = p."userId"
    where p."userId" = ${id}
      and u.image is not null
      and (p."showOnHome" = true or ${isMember})
      and (p."ageOk" = true or u.id = ${selfId})
  `;
  if (!r) return new Response("Not found", { status: 404 });
  return photoResponse(r.image);
}
