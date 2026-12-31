import { requireAdmin } from "@/lib/admin";
import { client } from "@/db";
import { notFound } from "next/navigation";
import AdminNav from "../../AdminNav";
import { sendDirectMessage } from "../../actions";

export const metadata = { title: "Message a member · Kave Admin" };
export default async function MessageMember({ params, searchParams }) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const [person] = await client`select u.id,u.name,p.headline,p.city from real_account u left join profile p on p."userId"=u.id where u.id=${id} limit 1`;
  if (!person) notFound();
  return (
    <main>
      <AdminNav />
      <p className="eyebrow">MEMBER FOLLOW-UP</p>
      <h1 className="title">Message {person.name || "this member"}</h1>
      <p className="lead">{[person.headline, person.city].filter(Boolean).join(" · ") || "Kave member"}</p>
      {query?.sent === "1" && <p className="why" role="status"><b>Message sent.</b> It is now in this member's Kave Community updates inbox.</p>}
      <section className="card admin-message-card">
        <h2>Send a private Kave message</h2>
        <p>This goes only to this member's Kave inbox. No email is sent.</p>
        <form action={sendDirectMessage} className="admin-message-form">
          <input type="hidden" name="userId" value={person.id} />
          <label>Subject<input name="title" required maxLength={100} placeholder="A quick note from Kave" /></label>
          <label>Message<textarea name="body" required rows={6} maxLength={2000} placeholder="Write a personal, useful message..." /></label>
          <label className="check"><input type="checkbox" name="confirm" value="yes" required /> I confirm this message should be sent only to this member.</label>
          <button className="primary">Send in-app message</button>
        </form>
      </section>
      <p className="meta"><a href="/admin/people">← Back to people</a></p>
    </main>
  );
}
