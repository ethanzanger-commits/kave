import { cafePins } from "@/lib/cafes";
import { CITIES } from "@/lib/cities";
export async function GET(req) {
  const place = new URL(req.url).searchParams.get("place") || "";
  if (!CITIES.includes(place)) return Response.json({ center: null, pins: [] }, { status: 400 });
  const result = await cafePins(place);
  return Response.json(result, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
