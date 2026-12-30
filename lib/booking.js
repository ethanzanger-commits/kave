import { CITIES } from "./cities.js";
import { parseIsraelDateTime } from "./israel-time.js";

export function validateCoffeeProposal({ when, place, meetingCity }, now = Date.now()) {
  const value = typeof when === "string" ? when.trim() : "";
  const name = typeof place === "string" ? place.trim() : "";
  const city = typeof meetingCity === "string" ? meetingCity.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return { ok: false, error: "Choose a valid date and time." };
  }
  const meetingTime = parseIsraelDateTime(value);
  if (!meetingTime) return { ok: false, error: "Choose a valid date and time." };
  if (meetingTime.getTime() <= Number(now)) return { ok: false, error: "Choose a future date and time in Israel." };
  if (!name || name.length > 100) return { ok: false, error: "Enter a café name and address (up to 100 characters)." };
  if (!CITIES.includes(city) || city === "Other in Israel") return { ok: false, error: "Choose a valid meeting city." };
  return { ok: true, when: value, place: `${name}, ${city}` };
}
