import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("failed profile reminders can be reclaimed, but sent or queued reminders cannot", async () => {
  const pg = new PGlite();
  await pg.exec(`create table reminder (
    id serial primary key,
    "userId" text not null,
    step integer not null,
    status text not null,
    error text,
    unique ("userId", step)
  )`);
  const claim = async (userId, step) => pg.query(
    `insert into reminder ("userId", step, status)
     values ($1, $2, 'queued')
     on conflict ("userId", step) do update
       set status = 'queued', error = null
       where reminder.status = 'failed'
     returning id`,
    [userId, step],
  );
  const first = await claim("member-a", 1);
  assert.equal(first.rows.length, 1);
  await pg.query("update reminder set status='failed', error='send failed' where id=$1", [first.rows[0].id]);
  const retry = await claim("member-a", 1);
  assert.equal(retry.rows.length, 1);
  const state = await pg.query("select status, error from reminder where id=$1", [first.rows[0].id]);
  assert.deepEqual(state.rows[0], { status: "queued", error: null });
  await pg.query("update reminder set status='sent' where id=$1", [first.rows[0].id]);
  assert.equal((await claim("member-a", 1)).rows.length, 0);
  await pg.close();
});
