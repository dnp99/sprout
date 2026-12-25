import { bankSyncFor } from "@/lib/bank-sync/access";
import { listPending } from "@/lib/bank-sync/pending";
import { bankRoute } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** Pending purchases for Upcoming. Empty with the feature off: syncing has stopped,
 *  so nothing would ever clear them. */
export function GET() {
  return bankRoute("GET /api/bank-sync/pending", async (user) =>
    ok({ items: (await bankSyncFor(user.id)) ? await listPending(user.id) : [] }),
  );
}
