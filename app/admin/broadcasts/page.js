import { requireAdmin } from "@/lib/admin";
import { client } from "@/db";
import AdminNav from "../AdminNav";
import { createBroadcast } from "../actions";
export default async function Broadcasts() {
 await requireAdmin();
 const rows = await client`select m.id,m.title,m.body,m.audience,m.filter_value,m.created_at,count(r.user_id)::int as recipients,count(r.read_at)::int as read_count from community_message m left join community_message_recipient r on r.message_id=m.id group by m.id order by m.created_at desc limit 30`;
 return <main><AdminNav/><h1>Community messages</h1>
 <p>Send updates directly to members' Kave accounts. No email blast and no exposed email addresses.</p>
 <section className="card"><h2>Compose a message</h2><form action={createBroadcast}>
 <label>Title<input name="title" required maxLength={100} placeholder="A quick update from Kave"/></label>
 <label>Message<textarea name="body" required rows={5} maxLength={2000} placeholder="Write a useful community update..."/></label>
 <label>Who should receive it?<select name="audience" defaultValue="all">
 <option value="all">All completed members</option><option value="incomplete">People who haven't completed their profile</option><option value="city">Members in a city</option><option value="industry">Members in an industry</option></select></label>
 <label>City or industry (only for a filtered audience)<input name="filterValue" maxLength={80} placeholder="e.g. Jerusalem or Technology"/></label>
 <label><input type="checkbox" name="confirm" value="yes" required/> I confirm this message should be sent to the selected audience.</label><p className="hint">Delivered inside Kave. This action does not send email.</p><button className="primary">Send community message</button>
 </form></section>
 <section className="card"><h2>Recent messages</h2>{rows.length===0?<p>No community messages yet.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Message</th><th>Audience</th><th>Recipients</th><th>Read</th><th>Sent</th></tr></thead><tbody>
 {rows.map(r=><tr key={r.id}><td><b>{r.title}</b><br/><small>{r.body}</small></td><td>{r.audience==="member"?"Individual member":r.audience}{r.audience==="member"&&r.recipient_name?": "+r.recipient_name:r.audience!=="member"&&r.filter_value?": "+r.filter_value:""}</td><td>{r.recipients}</td><td>{r.read_count}</td><td>{new Date(r.created_at).toLocaleDateString("en-IL")}</td></tr>)}</tbody></table></div>}</section>
 </main>;
}
