import { CITIES } from "./cities.js";

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;

function jerusalemMinute(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(now)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function validateCoffeeProposal({ when, place, meetingCity }, now = Date.now()) {
  const value = typeof when === "string" ? when.trim() : "";
  const name = typeof place === "string" ? place.trim() : "";
  const city = typeof meetingCity === "string" ? meetingCity.trim() : "";
  const match = LOCAL_DATETIME.exec(value);
  if (!match) return { ok: false, error: "Choose a valid date and time." };
  const [, year, month, day, hour, minute] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) {
    return { ok: false, error: "Choose a valid date and time." };
  }
  if (value <= jerusalemMinute(now)) return { ok: false, error: "Choose a future date and time in Israel." };
  if (!name || name.length > 100) return { ok: false, error: "Enter a café name and address (up to 100 characters)." };
  if (!CITIES.includes(city) || city === "Other in Israel") return { ok: false, error: "Choose a valid meeting city." };
  return { ok: true, when: value, place: `${name}, ${city}` };
}