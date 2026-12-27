import { answerCovered, listReview, parseCovered } from "@/lib/bank-sync/review";
import { bankRoute } from "@/lib/bank-sync/route";
import { badRequest, ok } from "@/lib/http";

/** Questions waiting in "Check these". Works with the feature switched off too, so
 *  nothing already received is stuck out of reach. */
export function GET() {
  return bankRoute("GET /api/bank-sync/review", async (user) =>
    ok({ items: await listReview(user.id) }),
  );
}

/** Say of several purchases at once that a group expense covers them. */
export function POST(request: Request) {
  return bankRoute("POST /api/bank-sync/review", async (user) => {
    const covered = parseCovered(await request.json().catch(() => null));
    if (!covered) return badRequest("Choose the group expenses.");
    return ok(await answerCovered(user.id, covered));
  });
}
