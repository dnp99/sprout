import { listGroupPurchases } from "@/lib/bank-sync/group-purchases";
import { bankRoute } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** What the person's groups cover, for Accounts. Works with the feature off, like the
 *  Personal records beside it. */
export function GET() {
  return bankRoute("GET /api/bank-sync/group-purchases", async (user) =>
    ok({ items: await listGroupPurchases(user.id) }),
  );
}
