import { groupBody, groupRequest } from "@/lib/groups/http";
import { id } from "@/lib/groups/validation";
import {
  getPersonalSettings,
  removeLinkedShares,
  savePersonalPrefs,
} from "@/lib/group-personal/repository";
import { parsePersonalPrefs } from "@/lib/group-personal/validation";

type Params = { params: Promise<{ id: string }> };

/** The signed-in member's own "My Personal ledger" settings for this group.
 * These never bump the group revision: they are personal, not group, data. */
export async function GET(request: Request, { params }: Params) {
  return groupRequest(request, async (userId) =>
    getPersonalSettings(userId, id((await params).id)),
  );
}
export async function PUT(request: Request, { params }: Params) {
  return groupRequest(request, async (userId) =>
    savePersonalPrefs(userId, id((await params).id), parsePersonalPrefs(await groupBody(request))),
  );
}
/** "Remove linked shares from Personal" — the member's own copies only. */
export async function DELETE(request: Request, { params }: Params) {
  return groupRequest(request, async (userId) => removeLinkedShares(userId, id((await params).id)));
}
