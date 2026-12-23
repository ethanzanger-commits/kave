"use server";
import { auth } from "@/auth";
import { client } from "@/db";
import { revalidatePath } from "next/cache";
export async function markCommunityMessageRead(fd){
 const s=await auth();if(!s?.user?.id)return;
 const id=String(fd.get("id")||"");if(!id||id.length>80)return;
 await client`update community_message_recipient set read_at=now() where message_id=${id} and user_id=${s.user.id} and read_at is null`;
 revalidatePath("/updates");
}
