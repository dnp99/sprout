import { groupBody, groupRequest } from "@/lib/groups/http";
import { listUnseenNotices, markNoticesSeen } from "@/lib/group-personal/repository";
import { parseNoticeIds } from "@/lib/group-personal/validation";

/** One-time Personal notices about group shares ("added", "removed — voided"). */
export async function GET(request: Request) {
  return groupRequest(request, async (userId) => ({ notices: await listUnseenNotices(userId) }));
}
export async function POST(request: Request) {
  return groupRequest(request, async (userId) => {
    await markNoticesSeen(userId, parseNoticeIds(await groupBody(request)));
    return { ok: true };
  });
}
