import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCoffeeProposal } from "../lib/booking.js";

const now = Date.parse("2026-12-30T06:00:00.000Z"); // 08:00 in Jerusalem

test("accepts a future proposal in a supported Israeli city", () => {
  assert.deepEqual(validateCoffeeProposal({
    when: "2026-12-30T09:00", place: "Cafe address", meetingCity: "Jerusalem",
  }, now), { ok: true, when: "2026-12-30T09:00", place: "Cafe address, Jerusalem" });
});

test("rejects past and current local times", () => {
  for (const when of ["2026-12-30T07:59", "2026-12-30T08:00"]) {
    assert.equal(validateCoffeeProposal({ when, place: "Cafe", meetingCity: "Jerusalem" }, now).ok, false);
  }
});

test("rejects malformed or impossible dates", () => {
  for (const when of ["", "2026-02-30T09:00", "2026-12-30 09:00", "2026-12-30T25:00"]) {
    assert.equal(validateCoffeeProposal({ when, place: "Cafe", meetingCity: "Jerusalem" }, now).ok, false);
  }
});

test("requires a café address and a supported city", () => {
  assert.equal(validateCoffeeProposal({ when: "2026-12-30T09:00", place: "", meetingCity: "Jerusalem" }, now).ok, false);
  assert.equal(validateCoffeeProposal({ when: "2026-12-30T09:00", place: "Cafe", meetingCity: "Other in Israel" }, now).ok, false);
  assert.equal(validateCoffeeProposal({ when: "2026-12-30T09:00", place: "Cafe", meetingCity: "Atlantis" }, now).ok, false);
});
test("rejects nonexistent Israel daylight-saving wall-clock times", () => {
  assert.equal(validateCoffeeProposal({
    when: "2026-03-27T02:30", place: "Cafe", meetingCity: "Jerusalem",
  }, now).ok, false);
});

test("compares actual instants across Israel daylight-saving offsets", () => {
  const summerNow = Date.parse("2026-07-15T06:00:00.000Z"); // 09:00 in Jerusalem
  assert.equal(validateCoffeeProposal({
    when: "2026-07-15T08:59", place: "Cafe", meetingCity: "Jerusalem",
  }, summerNow).ok, false);
  assert.equal(validateCoffeeProposal({
    when: "2026-07-15T09:01", place: "Cafe", meetingCity: "Jerusalem",
  }, summerNow).ok, true);
});
