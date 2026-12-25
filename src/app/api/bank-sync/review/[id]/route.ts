import { answerReview, parseAnswer } from "@/lib/bank-sync/review";
import { bankRoute, idParam } from "@/lib/bank-sync/route";
import { badRequest, ok } from "@/lib/http";

/** Answer one question. */
export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return bankRoute("POST /api/bank-sync/review/[id]", async (user) => {
    const answer = parseAnswer(await request.json().catch(() => null));
    if (!answer) return badRequest("Choose one of the answers.");
    await answerReview(user.id, await idParam(params), answer);
    return ok({ ok: true });
  });
}
