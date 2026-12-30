import { parseIsraelDateTime } from "./israel-time.js";

export const fmt = (value) => {
  const d = parseIsraelDateTime(value);
  return d ? d.toLocaleString("en-GB", {
    timeZone: "Asia/Jerusalem", weekday: "short", day: "numeric", month: "short",
    hour: "2-digit", minute: "2-digit",
  }) : value;
};

export const gcal = (m) => {
  const start = parseIsraelDateTime(m.when);
  if (!start) return null;
  const p = (d) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="
    + encodeURIComponent("Coffee on kave") + "&dates=" + p(start) + "/" + p(new Date(+start + 36e5))
    + "&location=" + encodeURIComponent(m.place || "");
};
