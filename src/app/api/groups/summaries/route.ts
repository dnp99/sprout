import { groupRequest } from "@/lib/groups/http";
import { groupSummaries } from "@/lib/groups/summaries";
import { month } from "@/lib/groups/validation";

/** Members, this month's spending and the caller's balance for each of their groups. */
export async function GET(request: Request) {
  return groupRequest(request, async (userId) => {
    const requested = new URL(request.url).searchParams.get("month");
    return {
      summaries: await groupSummaries(
        userId,
        month(requested ?? new Date().toISOString().slice(0, 7)),
      ),
    };
  });
}

export const maxDuration = 60;
