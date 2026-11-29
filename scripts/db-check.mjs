// Read-only. Shows how many members exist and whether any stored emails use + aliases (addresses are masked).
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
const mask = (e) => String(e).replace(/^(.).*?(\+.*)?(@.*)$/, (_, a, b, c) => a + "***" + (b ? "+***" : "") + c);
const [t] = await sql`select count(*)::int n, count(*) filter (where email like '%+%@%')::int plus, count(*) filter (where email is null)::int noemail from "user" where id not like 'demo-%'`;
console.log(`Real accounts: ${t.n} | with a + alias: ${t.plus} | without an email: ${t.noemail}`);
const rows = await sql`select u.email, coalesce(p."isDemo", false) demo, coalesce(p."ageOk", false) done from "user" u left join profile p on p."userId" = u.id where u.email like '%+%@%' order by u."createdAt" desc limit 10`;
rows.forEach((r) => console.log(" ", mask(r.email), r.demo ? "(demo)" : "", r.done ? "(profile complete: receives weekly emails)" : ""));
