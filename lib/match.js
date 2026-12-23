import { cityOf } from "./place.js";
const low = (x) => String(x ?? "").trim().toLocaleLowerCase();
const STOP = new Set(["about", "after", "also", "and", "are", "can", "for", "from", "have", "help", "into", "just", "looking", "need", "that", "the", "their", "them", "they", "this", "want", "with", "you", "your"]);
const words = (t) => {
  const tokens = String(t || "").normalize("NFKC").toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const result = new Set();
  for (const token of tokens) {
    if (!STOP.has(token)) result.add(token);
    // Hebrew commonly attaches conjunctions and prepositions to the next word.
    let stem = token;
    while (/^[והבכלמש]/u.test(stem) && [...stem].length > 3) {
      stem = [...stem].slice(1).join("");
      if (!STOP.has(stem)) result.add(stem);
    }
  }
  return result;
};
export const shared = (a, b) => { const mine = new Set((a.skills || []).map(low)); const seen = new Set(); return (b.skills || []).filter((x) => { const key = low(x); if (!key || !mine.has(key) || seen.has(key)) return false; seen.add(key); return true; }); };
export const helps = (a, b) => { const w = words(a.lookingFor); return [...words(b.canHelp)].filter((x) => w.has(x)); };
// A transparent, symmetric score: both people get equal credit for what they can offer each other.
// City is a gentle convenience bonus, never a requirement; nationwide introductions remain eligible.
export function matchBreakdown(a, b) {
  const skills = shared(a, b).length;
  const aCanHelp = helps(a, b).length;
  const bCanHelp = helps(b, a).length;
  const sameIndustry = !!(a.industry && b.industry && low(a.industry) === low(b.industry));
  const sameCity = !!(cityOf(a) && cityOf(a) === cityOf(b));
  const components = {
    sharedSkills: skills * 2,
    mutualValue: (aCanHelp + bCanHelp) * 3,
    sameIndustry: sameIndustry ? 1 : 0,
    sameCity: sameCity ? 2 : 0,
  };
  return { score: Object.values(components).reduce((sum, value) => sum + value, 0), components, signals: { skills, aCanHelp, bCanHelp, sameIndustry, sameCity } };
}
export const score = (a, b) => matchBreakdown(a, b).score;
// Learns from "did it happen?" answers: lean toward the kinds of people past coffees worked with.
export const learn = (c, hist) => hist.reduce((t, h) => t + (h.met ? 1 : -1) * (shared(c, h.p).length + (c.industry && c.industry === h.p.industry ? 1 : 0)), 0);
export function why(a, b) {
  const w = [], s = shared(a, b), h = helps(a, b);
  if (h.length) w.push(`they can help with ${h[0]}`);
  if (s.length) w.push(`you both know ${s.slice(0, 2).join(" and ")}`);
  if (a.industry && a.industry === b.industry) w.push(`you're both in ${b.industry}`);
  if (a.neighborhood && a.neighborhood === b.neighborhood) w.push(`you're both around ${b.neighborhood}`);
  return w.length ? w.join(", ") + "." : "Different corners of the scene, which is the point.";
}
// Structured reasons for "Why you two should meet". Every line comes from real profile data; nothing is invented.
export function reasons(a, b) {
  const r = [], s = shared(a, b), h = helps(a, b), g = helps(b, a);
  if (s.length) r.push({ k: "Shared skills", t: `You both know ${s.slice(0, 3).join(", ")}.` });
  if (h.length) r.push({ k: "They can help you", t: `Their "can help with" overlaps with what you want to learn: ${h.slice(0, 3).join(", ")}.` });
  if (g.length) r.push({ k: "You can help them", t: `What you can offer overlaps with what they want to learn: ${g.slice(0, 3).join(", ")}.` });
  if (h.length && g.length) r.push({ k: "Mutual value", t: "There is a concrete reason for both of you to meet." });
  if (a.industry && a.industry === b.industry) r.push({ k: "Same field", t: `You both work in ${b.industry}.` });
  else if (a.industry && b.industry) r.push({ k: "Different field", t: `You're in ${a.industry}, they're in ${b.industry}: a chance to see another side.` });
  const ca = cityOf(a), cb = cityOf(b);
  if (ca && ca === cb) r.push({ k: "Nearby", t: `You're both in ${cb}.` });
  return r;
}
export const starters = (a, b) => {
  const s = shared(a, b)[0], w = [];
  if (s) w.push(`You both know ${s}: what's the most surprising thing you've learned about it?`);
  if (b.industry) w.push(`What's changing fastest in ${b.industry} right now?`);
  w.push("What's the best thing you've launched, built or fixed lately?", "What would you work on if time and money weren't a problem?",
    `Where's the best coffee in ${b.neighborhood || "town"}, and what do you order?`, "What's one thing you wish you'd known earlier in your career?");
  return w.slice(0, 5);
};
