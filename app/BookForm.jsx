"use client";
import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CITIES } from "@/lib/cities";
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
export default function BookForm({ id, schedule, hood }) {
  const [place, setPlace] = useState("");
  const [meetingCity, setMeetingCity] = useState(hood || "");
  const [when, setWhen] = useState("");
  const [quick, setQuick] = useState([]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const router = useRouter();
  const mapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("cafes in " + (meetingCity || hood || "Israel"));
  const selectedMapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([place, meetingCity || hood].filter(Boolean).join(" "));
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
      <input type="hidden" name="meetingCity" value={meetingCity} />
      <h3 style={{ margin: ".4rem 0 .2rem" }}>1. Pick a public spot</h3>
      <label>City for this coffee<select value={meetingCity} onChange={(e) => { setMeetingCity(e.target.value); setPlace(""); }}><option value="">Choose a city</option>{CITIES.filter((c) => c !== "Other in Israel").map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
      <p className="hint">Choose the city that works for both of you. It can be different from either person's home city.</p>
      <p className="meta"><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Open Google Maps to find a café</a></p>
      <label htmlFor={"place-" + id}>Café and address</label>
      <input id={"place-" + id} name="place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Enter the café name and address" required autoComplete="off" />
      {place && <p className="meta"><a href={selectedMapsUrl} target="_blank" rel="noopener noreferrer">Find this place on Google Maps</a></p>}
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
