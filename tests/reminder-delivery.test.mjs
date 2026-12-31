import assert from "node:assert/strict";
import { test } from "node:test";
import { allDelivered } from "../lib/reminder-delivery.js";

test("a reminder batch is complete only when every expected recipient succeeds", () => {
  assert.equal(allDelivered([true, true], 2), true);
  assert.equal(allDelivered([true, false], 2), false);
  assert.equal(allDelivered([false, true], 2), false);
  assert.equal(allDelivered([true], 2), false);
  assert.equal(allDelivered([], 2), false);
});

test("invalid recipient counts never mark a batch complete", () => {
  assert.equal(allDelivered([true], 0), false);
  assert.equal(allDelivered([true], -1), false);
  assert.equal(allDelivered([true], 1.5), false);
});
