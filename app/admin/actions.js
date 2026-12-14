"use server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/isAdmin";
import { client } from "@/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
async function admin() { const s = await auth(); if (!s || !isAdmin(s.user.email)) throw new Error("Admin only"); }
export async function createCircle(fd) {
  await admin();
  const name = String(fd.get("name") || "").trim().slice(0, 60), blurb = String(fd.get("blurb") || "").trim().slice(0, 200);
  if (!name) return;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "circle";
  await client`insert into circle (slug, name, blurb) values (${slug}, ${name}, ${blurb}) on conflict do nothing`;
  revalidatePath("/admin/circles");
}
export async function toggleReminders() {
  await admin();
  const [r] = await client`select value from setting where key = 'reminders_paused'`;
  await client`insert into setting (key, value) values ('reminders_paused', ${r?.value === "1" ? "0" : "1"}) on conflict (key) do update set value = excluded.value`;
  revalidatePath("/admin/growth");
}
export async function saveReminderSettings(fd) {
  await admin();
  for (const k of ["h1", "h2", "h3"]) { const v = Math.max(1, Math.min(720, Math.round(Number(fd.get(k)) || 0))); await client`insert into setting (key, value) values (${k}, ${String(v)}) on conflict (key) do update set value = excluded.value`; }
  revalidatePath("/admin/growth");
}

export async function createExperiment(fd) {
  await admin();
  const g = (k, n) => String(fd.get(k) || "").trim().slice(0, n) || null;
  if (!g("name", 120)) return;
  await client`insert into experiment (name, hypothesis, channel, "startsOn", "endsOn", metric) values (${g("name", 120)}, ${g("hypothesis", 400)}, ${(g("channel", 30) || "").toLowerCase() || null}, ${g("startsOn", 10)}, ${g("endsOn", 10)}, ${g("metric", 120)})`;
  revalidatePath("/admin/experiments");
}
export async function updateExperiment(fd) {
  await admin();
  const status = ["planned", "running", "done"].includes(fd.get("status")) ? fd.get("status") : "running";
  await client`update experiment set status = ${status}, result = ${String(fd.get("result") || "").slice(0, 600) || null}, learnings = ${String(fd.get("learnings") || "").slice(0, 600) || null} where id = ${String(fd.get("id"))}`;
  revalidatePath("/admin/experiments");
}

// Stories and spotlights. A story is never shown until approved; details (name, headline, photo) only go out when the member consented.
export async function reviewStory(fd) {
  await admin();
  const id = String(fd.get("id")), act = String(fd.get("a"));
  const [st] = await client`select "consentDetails" from story where id = ${id}`; if (!st) return;
  if (act === "approve") await client`update story set status = 'approved', "reviewedAt" = now() where id = ${id}`;
  else if (act === "reject") await client`update story set status = 'rejected', spotlight = false, "reviewedAt" = now() where id = ${id}`;
  else if (act === "spotlight" && st.consentDetails) await client`update story set status = 'approved', spotlight = true, "reviewedAt" = now() where id = ${id}`;
  else if (act === "unspotlight") await client`update story set spotlight = false where id = ${id}`;
  else if (act === "published") {
    const u = String(fd.get("postUrl") || "").trim();
    await client`update story set status = 'published', "publishedAt" = now(), "postUrl" = ${/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i.test(u) ? u.slice(0, 300) : null} where id = ${id} and status in ('approved', 'published')`;
  }
  revalidatePath("/admin/stories");
}

 
// Community announcements are delivered in-app only; this action never sends email.
export async function createBroadcast(fd) {
 const s=await auth();
 if(!s || !isAdmin(s.user.email)) throw new Error("Admin only");
 const title=String(fd.get("title")||"").trim().slice(0,100);
 const body=String(fd.get("body")||"").trim().slice(0,2000);
 const audience=String(fd.get("audience")||"all");
 const filterValue=String(fd.get("filterValue")||"").trim().slice(0,80);
 if(fd.get("confirm")!=="yes"||!title||!body||!["all","incomplete","city","industry"].includes(audience))return;
 if((audience==="city"||audience==="industry")&&!filterValue)return;
 const [message]=await client`insert into community_message (title,body,audience,filter_value,created_by) values (${title},${body},${audience},${filterValue||null},${s.user.id}) returning id`;
 if(!message?.id)throw new Error("Could not create community message");
 if(audience==="all"){
  await client`insert into community_message_recipient (message_id,user_id) select ${message.id},p."userId" from profile p where p."ageOk"=true and coalesce(p."isDemo",false)=false on conflict do nothing`;
 }else if(audience==="incomplete"){
  await client`insert into community_message_recipient (message_id,user_id) select ${message.id},u.id from "user" u left join profile p on p."userId"=u.id where coalesce(p."isDemo",false)=false and p."ageOk" is distinct from true and u.id<>${s.user.id} on conflict do nothing`;
 }else if(audience==="city"){
  await client`insert into community_message_recipient (message_id,user_id) select ${message.id},p."userId" from profile p where p."ageOk"=true and coalesce(p."isDemo",false)=false and lower(coalesce(p.city,''))=lower(${filterValue}) on conflict do nothing`;
 }else{
  await client`insert into community_message_recipient (message_id,user_id) select ${message.id},p."userId" from profile p where p."ageOk"=true and coalesce(p."isDemo",false)=false and lower(coalesce(p.industry,''))=lower(${filterValue}) on conflict do nothing`;
 }
 revalidatePath("/admin/broadcasts");
}

 
// Send a private, in-app note to one real member. This never sends email.
export async function sendDirectMessage(fd) {
  const s = await auth();
  if (!s || !isAdmin(s.user.email)) throw new Error("Admin only");
  const userId = String(fd.get("userId") || "").trim().slice(0, 80);
  const title = String(fd.get("title") || "").trim().slice(0, 100);
  const body = String(fd.get("body") || "").trim().slice(0, 2000);
  if (fd.get("confirm") !== "yes" || !userId || !title || !body) throw new Error("Complete the message and confirm the recipient.");
  const rows = await client`with target as (
      select id from real_account where id = ${userId} and id <> ${s.user.id}
    ), new_message as (
      insert into community_message (title, body, audience, filter_value, created_by)
      select ${title}, ${body}, 'member', target.id, ${s.user.id} from target
      returning id
    )
    insert into community_message_recipient (message_id, user_id)
    select new_message.id, target.id from new_message cross join target
    on conflict do nothing
    returning message_id`;
  if (!rows.length) throw new Error("That member could not be found. Refresh the People page and try again.");
  revalidatePath("/admin/people");
  revalidatePath("/admin/broadcasts");
  revalidatePath("/updates");
  revalidatePath(`/admin/message/${userId}`);
  redirect(`/admin/message/${userId}?sent=1`);
}
