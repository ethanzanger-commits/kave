import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const pg = new PGlite();
await pg.exec(`
  create table "user" (id text primary key);
  create table "match" (id text primary key, a text, b text);
  create table profile ("userId" text primary key);
`);

for (const file of [
  "kave13-community-messages.sql",
  "kave14-coffee-proposal-reminders.sql",
  "kave15-profile-geography.sql",
]) {
  const sql = fs.readFileSync(new URL("../migrations/" + file, import.meta.url), "utf8");
  await pg.exec(sql);
  await pg.exec(sql);
}

const columns = (table) => pg.query(
  "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1",
  [table],
).then((r) => new Set(r.rows.map((x) => x.column_name)));

const matchColumns = await columns("match");
const profileColumns = await columns("profile");
assert.ok(matchColumns.has("proposedAt"));
assert.ok(matchColumns.has("proposalReminded"));
assert.ok(profileColumns.has("workCity"));
assert.ok(profileColumns.has("travelAreas"));

const tables = await pg.query(
  "select table_name from information_schema.tables where table_schema = 'public'",
);
const names = new Set(tables.rows.map((x) => x.table_name));
assert.ok(names.has("community_message"));
assert.ok(names.has("community_message_recipient"));

await pg.query('insert into "user" (id) values ($1)', ["admin"]);
await pg.query('insert into "user" (id) values ($1)', ["member"]);
await pg.query(
  "insert into community_message (title, body, audience, created_by) values ($1, $2, $3, $4)",
  ["Welcome", "Hello", "all", "admin"],
);
const message = await pg.query("select id from community_message limit 1");
await pg.query(
  "insert into community_message_recipient (message_id, user_id) values ($1, $2)",
  [message.rows[0].id, "member"],
);
const recipients = await pg.query("select count(*)::int as count from community_message_recipient");
assert.equal(recipients.rows[0].count, 1);

console.log("PASS release migrations 13–15 apply twice and support expected records");
await pg.close();
