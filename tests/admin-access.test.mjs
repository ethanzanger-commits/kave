import assert from "node:assert/strict";
import { test } from "node:test";
import { isAdmin } from "../lib/isAdmin.js";

const original = process.env.ADMIN_EMAIL;

test("admin allowlist accepts an exact email", () => {
  process.env.ADMIN_EMAIL = "owner@example.com";
  assert.equal(isAdmin("owner@example.com"), true);
});

test("admin allowlist ignores case and surrounding whitespace", () => {
  process.env.ADMIN_EMAIL = " Owner@Example.com , other@example.com ";
  assert.equal(isAdmin("owner@example.COM"), true);
  assert.equal(isAdmin(" OTHER@example.com "), true);
});

test("admin allowlist rejects partial email and an unlisted account", () => {
  process.env.ADMIN_EMAIL = "owner@example.com";
  assert.equal(isAdmin("owner"), false);
  assert.equal(isAdmin("owner+other@example.com"), false);
  assert.equal(isAdmin("other@example.com"), false);
});

test("admin allowlist safely rejects missing email or configuration", () => {
  process.env.ADMIN_EMAIL = "";
  assert.equal(isAdmin("owner@example.com"), false);
  process.env.ADMIN_EMAIL = "owner@example.com";
  assert.equal(isAdmin(""), false);
  assert.equal(isAdmin(null), false);
});

test.after(() => {
  if (original === undefined) delete process.env.ADMIN_EMAIL;
  else process.env.ADMIN_EMAIL = original;
});
