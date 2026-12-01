import AdminNav from "../AdminNav";
import { auth } from "@/auth";
import { client } from "@/db";
import { redirect } from "next/navigation";
import { short } from "@/lib/leaders";
import { reviewStory } from "../actions";
export const metadata = { title: "Stories · Kave admin" };
const ORDER = { pending: 0, approved: 1, published: 2, rejected: 3 };
export default async function Stories() {
  const s = await auth();
  if (!s || !process.env.ADMIN_EMAIL || s.user.email !== process.env.ADMIN_EMAIL) redirect("/");
  let rows = [], err = "";
  try { rows = await client`select st.id, st.body, st."consentDetails", st.status, st.spotlight, st."postUrl", st.at, u.name, u.email, (u.image is not null) as has_photo, p.headline, p.city from story st join "user" u on u.id = st."userId" left join profile p on p."userId" = st."userId" order by st.at desc limit 200`; }
  catch { err = "Run migrations/kave9-growth2.sql in Neon to turn on stories."; }
  rows.sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9));
  // What can be shown publicly: the story always needs the member's consent; their name, role and photo need the second consent.
  const who = (r) => r.consentDetails ? `${short(r.name, r.email)}${r.headline ? ", " + r.headline : ""}${r.city ? ", " + r.city : ""}` : "A Kave member";
  const draft = (r) => `${r.body}\n\n${r.consentDetails ? who(r) : "A Kave member"}, on Kave.\n\nKave introduces professionals across Israel to people worth meeting over coffee.`;
  return (
    <main>
      <AdminNav />
      <h1>Coffee stories</h1>
      <p className="lead">Members choose to send these. Nothing is shown anywhere until you approve it. Names, roles and photos appear only where the member ticked the second consent box.</p>
      {err && <p className="why">{err}</p>}
      {!err && rows.length === 0 && <div className="empty"><b>No stories yet.</b> They arrive after members mark a coffee as done.</div>}
      {rows.map((r) => (
        <div className="card" key={r.id}>
          <p className="meta" style={{ margin: 0 }}><b>{r.status}</b>{r.spotlight ? " · member spotlight" : ""} · {new Date(r.at).toLocaleDateString("en-GB")}</p>
          <p style={{ fontSize: "1.1rem" }}>{r.body}</p>
          <p className="meta">Would appear as: <b>{who(r)}</b>{r.consentDetails ? (r.has_photo ? ". Photo allowed." : ". No photo on file.") : ". Details not consented, keep anonymous."}</p>
          <details><summary>LinkedIn draft</summary><textarea readOnly rows={7} value={draft(r)} onFocus={(e) => e.target.select()} /></details>
          <form action={reviewStory}><input type="hidden" name="id" value={r.id} />
            <div className="actions">
              {r.status !== "approved" && r.status !== "published" && <button name="a" value="approve" className="primary">Approve</button>}
              {r.consentDetails && !r.spotlight && r.status !== "rejected" && <button name="a" value="spotlight">Make spotlight</button>}
              {r.spotlight && <button name="a" value="unspotlight">Remove spotlight</button>}
              {r.status !== "rejected" && <button name="a" value="reject">Reject</button>}
            </div></form>
          {(r.status === "approved" || r.status === "published") && <form action={reviewStory}><input type="hidden" name="id" value={r.id} />
            <label>LinkedIn post link, once it's live<input name="postUrl" defaultValue={r.postUrl || ""} placeholder="https://www.linkedin.com/posts/..." /></label>
            <button name="a" value="published">Mark as published</button></form>}
        </div>))}
    </main>
  );
}
