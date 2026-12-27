const UA = { "User-Agent": "kave-app (beta)" };
// Free OpenStreetMap data. Only display address or seating details when the source explicitly supplies them.
export async function cafePins(place) {
  const none = { center: null, pins: [] };
  if (!place) return none;
  try {
    const g = await (await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`, { headers: UA, next: { revalidate: 604800 } })).json();
    if (!g[0]) return none;
    const q = `[out:json][timeout:10];(node(around:2500,${g[0].lat},${g[0].lon})[amenity=cafe][name];way(around:2500,${g[0].lat},${g[0].lon})[amenity=cafe][name];);out center tags 30;`;
    const o = await (await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded", ...UA } })).json();
    const seen = new Set(), pins = [];
    for (const e of o.elements || []) {
      const tags = e.tags || {}, name = tags.name;
      if (!name || pins.length >= 12) continue;
      if (tags.indoor_seating === "no" && tags.outdoor_seating === "no") continue;
      const lat = Number(e.lat ?? e.center?.lat), lon = Number(e.lon ?? e.center?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
      const address = [street, tags["addr:city"] || tags["addr:suburb"]].filter(Boolean).join(", ");
      const key = [name, address, lat, lon].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const seating = tags.indoor_seating === "yes" ? "Indoor seating listed" : tags.outdoor_seating === "yes" ? "Outdoor seating listed" : "Seating not listed";
      pins.push({ name, lat, lon, address, seating });
    }
    return { center: { lat: Number(g[0].lat), lon: Number(g[0].lon) }, pins };
  } catch { return none; }
}
export const cafes = async (place) => (await cafePins(place)).pins.map((x) => x.name).slice(0, 6);
