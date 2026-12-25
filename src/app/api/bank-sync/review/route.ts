import { listReview } from "@/lib/bank-sync/review";
import { bankRoute } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** Questions waiting in "Check these". Works with the feature switched off too, so
 *  nothing already received is stuck out of reach. */
export function GET() {
  return bankRoute("GET /api/bank-sync/review", async (user) =>
    ok({ items: await listReview(user.id) }),
  );
}
