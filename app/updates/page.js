import Nav from "../Nav";
import { auth } from "@/auth";
import { client } from "@/db";
import { redirect } from "next/navigation";
import { markCommunityMessageRead } from "./actions";
export const metadata={title:"Kave updates"};
export default async function Updates(){
 const s=await auth();if(!s?.user?.id)redirect("/login");
 const rows=await client`select m.id,m.title,m.body,m.created_at,r.read_at from community_message_recipient r join community_message m on m.id=r.message_id where r.user_id=${s.user.id} order by m.created_at desc limit 100`;
 return <main><Nav/><div className="inbox-head"><div><p className="eyebrow">THE KAVE COMMUNITY</p><h1 className="title">Community updates</h1><p className="lede">News and notes from the Kave team.</p></div></div>
 {rows.length?<div className="inbox-list">{rows.map(r=><article className={"inbox-row"+(!r.read_at?" is-unread":"")} key={r.id} style={{alignItems:"flex-start"}}>
 <span className="inbox-avatar" aria-hidden="true">k</span><div className="inbox-copy"><b className="inbox-name">{r.title}</b><p style={{whiteSpace:"pre-wrap",margin:0,lineHeight:1.6}}>{r.body}</p><small className="meta">{new Date(r.created_at).toLocaleDateString("en-IL",{day:"numeric",month:"long",year:"numeric"})}</small>
 {!r.read_at&&<form action={markCommunityMessageRead}><input type="hidden" name="id" value={r.id}/><button>Mark as read</button></form>}</div></article>)}</div>
 :<section className="inbox-empty"><span className="inbox-coffee">☕</span><h2>Nothing new just yet.</h2><p>Community updates from Kave will show up here.</p><a className="primary" href="/discover">Discover people</a></section>}</main>;
}
