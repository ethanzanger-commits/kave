"use client";
import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
const CafeMap = dynamic(() => import("./CafeMap"), { ssr: false });
const pad = (n) => String(n).padStart(2, "0");
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
// Next working days in Israel are Sunday to Thursday. Computed in the browser so the times match the member's clock.
function slots() {
  const out = []; const d = new Date(); d.setDate(d.getDate() + 1);
  while (out.length < 4) {
    if (d.getDay() !== 5 && d.getDay() !== 6) for (const h of [9, 16]) { const x = new Date(d); x.setHours(h, 0, 0, 0); out.push({ v: local(x), l: `${x.toLocaleDateString("en-GB", { weekday: "short" })} ${pad(h)}:00` }); }
    d.setDate(d.getDate() + 1);
  }
  return out.slice(0, 4);
}
export default function BookForm({ id, cafes, schedule, hood, center, pins }) {
  const [place, setPlace] = useState("");
  const [when, setWhen] = useState("");
  const [map, setMap] = useState(false);
  const [quick, setQuick] = useState([]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const router = useRouter();
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    setError("");
    setSent(false);
    startTransition(async () => {
      try {
        await schedule(data);
        setSent(true);
        router.refresh();
      } catch {
        setError("We couldn't send your suggestion. Check the details and try again.");
      }
    });
  }
  useEffect(() => setQuick(slots()), []);
  return (
    <form onSubmit={submit} className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
      <input type="hidden" name="id" value={id} />
      <h3 style={{ margin: ".4rem 0 .2rem" }}>1. Pick a public spot</h3>
      <p className="quick">{cafes.map((c) => <button type="button" key={c} className="chip" aria-pressed={place === c} onClick={() => setPlace(c)}>{c}</button>)}</p>
      <p className="meta"><a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("cafes near " + (hood || ""))} target="_blank" rel="noopener noreferrer">Browse cafés on Google Maps</a></p>
      {center && pins?.length > 0 && (map ? <CafeMap center={center} pins={pins} onPick={setPlace} /> : <button type="button" className="sm" onClick={() => setMap(true)}>Show cafés on a map</button>)}
      <label htmlFor={"place-" + id}>Café</label>
      <input id={"place-" + id} name="place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Which café?" required autoComplete="off" />
      {place && <><p className="meta">{pins?.find((p) => p.name === place)?.address || "Address not supplied by the café directory."}{pins?.find((p) => p.name === place)?.seating ? ` · ${pins.find((p) => p.name === place).seating}` : ""}</p><p className="meta"><a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place + " " + (hood || ""))} target="_blank" rel="noopener noreferrer">Check it on Google Maps</a></p></>}
      <h3 style={{ margin: "1.2rem 0 .2rem" }}>2. Pick a time</h3>
      {quick.length > 0 && <p className="quick" role="group" aria-label="Quick times">{quick.map((x) => <button type="button" key={x.v} className="chip" aria-pressed={when === x.v} onClick={() => setWhen(x.v)}>{x.l}</button>)}</p>}
      <label htmlFor={"when-" + id}>Date and time</label>
      <input id={"when-" + id} name="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
      <p className="hint">Kave suggests a few upcoming working-day slots. You can choose any date and time. They can accept, decline, or suggest another.</p>
      <button className="primary" style={{ marginTop: ".8rem" }} disabled={pending}>{pending ? "Sending suggestion…" : "Suggest this coffee"}</button>
      {error && <p className="err" role="alert">{error}</p>}
      {sent && <p className="meta" role="status">Your suggestion was sent.</p>}
    </form>
  );
}
