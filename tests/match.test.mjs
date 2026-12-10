import assert from "node:assert/strict";
import { test } from "node:test";
import { matchBreakdown, score, helps, reasons } from "../lib/match.js";

test("matching score is symmetric: neither member's value is weighted more", () => {
  const a = { city: "Tel Aviv", industry: "Technology", skills: ["Growth", "Product"], lookingFor: "hiring strategy" };
  const b = { city: "Tel Aviv", industry: "technology", skills: ["growth", "Design"], canHelp: "hiring strategy" };
  assert.equal(score(a, b), score(b, a));
});

test("two-way professional value is scored and explained", () => {
  const a = { lookingFor: "hiring strategy", canHelp: "product analytics" };
  const b = { lookingFor: "product analytics", canHelp: "hiring strategy" };
  const result = matchBreakdown(a, b);
  assert.equal(result.signals.aCanHelp, 1);
  assert.equal(result.signals.bCanHelp, 1);
  assert.equal(result.components.mutualValue, 6);
  assert.ok(reasons(a, b).some((r) => r.k === "Mutual value"));
});

test("Hebrew profile terms can match", () => {
  const a = { lookingFor: "מנטור בתחום שיווק דיגיטלי" };
  const b = { canHelp: "מנטורינג ושיווק דיגיטלי" };
  assert.ok(helps(a, b).includes("שיווק"));
  assert.ok(helps(a, b).includes("דיגיטלי"));
});

test("different cities do not exclude otherwise valuable introductions", () => {
  const a = { city: "Jerusalem", skills: ["Finance"] };
  const b = { city: "Haifa", skills: ["finance"] };
  const result = matchBreakdown(a, b);
  assert.equal(result.components.sameCity, 0);
  assert.ok(result.score > 0);
});

test("city is only a small convenience bonus, not a hard matching rule", () => {
  const a = { city: "Jerusalem", skills: ["Finance"] };
  const b = { city: "Jerusalem", skills: ["finance"] };
  const c = { city: "Haifa", skills: ["finance"] };
  assert.equal(score(a, b) - score(a, c), 2);
});
