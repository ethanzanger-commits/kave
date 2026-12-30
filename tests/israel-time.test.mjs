import assert from "node:assert/strict";
import { test } from "node:test";
import { parseIsraelDateTime } from "../lib/israel-time.js";

test("converts Israel winter wall-clock time to UTC", () => {
  assert.equal(parseIsraelDateTime("2026-12-30T09:00").toISOString(), "2026-12-30T07:00:00.000Z");
});

test("converts Israel summer wall-clock time using daylight saving", () => {
  assert.equal(parseIsraelDateTime("2026-07-15T09:00").toISOString(), "2026-07-15T06:00:00.000Z");
});

test("rejects impossible and nonexistent Israel local times", () => {
  assert.equal(parseIsraelDateTime("2026-02-30T09:00"), null);
  assert.equal(parseIsraelDateTime("2026-03-27T02:30"), null);
});

test("preserves explicit UTC timestamps", () => {
  assert.equal(parseIsraelDateTime("2026-12-30T07:00:00.000Z").toISOString(), "2026-12-30T07:00:00.000Z");
});
