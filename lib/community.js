import { memberCount } from "./members.js";
// Community counter: members (see lib/members.js) against the next milestone. Milestones come from the MILESTONES env var.
export async function communityStats(q, ms = process.env.MILESTONES || "50,100,250,500,1000") {
  try {
    const count = await memberCount(q);
    const list = ms.split(",").map(Number).filter((x) => x > 0).sort((a, b) => a - b);
    const target = list.find((m) => m > count) || list[list.length - 1] || 50;
    return { count, target, remaining: Math.max(0, target - count) };
  } catch { return { count: 0, target: 50, remaining: 50 }; }
}
