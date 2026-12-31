const ZONE = "Asia/Jerusalem";
// datetime-local values have no offset; interpret them as wall-clock time in Israel.
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

function zonedParts(date) {
  return Object.fromEntries(partsFormatter.formatToParts(date).map((part) => [part.type, part.value]));
}

export function parseIsraelDateTime(value) {
  if (typeof value !== "string") return null;
  const match = LOCAL.exec(value);
  if (!match) {
    const explicit = new Date(value);
    return Number.isNaN(explicit.getTime()) ? null : explicit;
  }

  const [, ys, ms, ds, hs, mins, secs = "00"] = match;
  const wanted = [Number(ys), Number(ms), Number(ds), Number(hs), Number(mins), Number(secs)];
  const base = Date.UTC(wanted[0], wanted[1] - 1, wanted[2], wanted[3], wanted[4], wanted[5]);
  const check = new Date(base);
  if (check.getUTCFullYear() !== wanted[0] || check.getUTCMonth() + 1 !== wanted[1] || check.getUTCDate() !== wanted[2]) return null;

  // Solve wall-clock = UTC + zone offset. Re-evaluate the IANA offset until stable.
  let guess = base;
  for (let i = 0; i < 4; i++) {
    const p = zonedParts(new Date(guess));
    const localAsUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
    const next = base - (localAsUtc - guess);
    if (next === guess) break;
    guess = next;
  }

  const final = zonedParts(new Date(guess));
  const actual = [Number(final.year), Number(final.month), Number(final.day), Number(final.hour), Number(final.minute), Number(final.second)];
  return actual.every((n, i) => n === wanted[i]) ? new Date(guess) : null;
}
