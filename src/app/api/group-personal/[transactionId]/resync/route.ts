import { groupRequest } from "@/lib/groups/http";
import { id } from "@/lib/groups/validation";
import { resyncLinkedCopy } from "@/lib/group-personal/repository";

/** Re-link a hand-edited group share to its group record (plan 036). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ transactionId: string }> },
) {
  return groupRequest(request, async (userId) =>
    resyncLinkedCopy(userId, id((await params).transactionId)),
  );
}
