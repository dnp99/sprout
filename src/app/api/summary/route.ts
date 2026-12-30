import { getSessionUser } from "@/lib/auth/currentUser";
import { listBudgetChanges } from "@/lib/budget-plan/changes-repository";
import { listBusinesses } from "@/lib/businesses/repository";
import { listGoals } from "@/lib/goals/repository";
import { listOrCreateDefaultIncomeSources } from "@/lib/income-sources/repository";
import { getDb } from "@/db";
import { needsCategorySet } from "@/lib/categories/setup-repository";
import { ok, serverError, unauthorized } from "@/lib/http";
import { summaryNow } from "@/lib/summary-day";
import { listRecurring } from "@/lib/recurring/repository";
import { getBudgetSummary, listCategories } from "@/lib/transactions/repository";

/** `?today=YYYY-MM-DD` is the device's calendar day, so month totals roll over
 *  at the user's midnight rather than UTC's. */
export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const now = summaryNow(new URL(request.url).searchParams.get("today"));
    const [
      summary,
      categories,
      goals,
      recurring,
      incomeSources,
      businesses,
      budgetChanges,
      askCategorySet,
    ] = await Promise.all([
      getBudgetSummary(user.id, now),
      listCategories(user.id, now),
      listGoals(user.id),
      listRecurring(user.id),
      listOrCreateDefaultIncomeSources(user.id),
      listBusinesses(user.id),
      listBudgetChanges(user.id),
      needsCategorySet(getDb(), user.id),
    ]);
    return ok({
      user,
      summary,
      categories,
      goals,
      recurring,
      incomeSources,
      businesses,
      budgetChanges,
      askCategorySet,
    });
  } catch (error) {
    console.error("GET /api/summary failed:", error);
    return serverError();
  }
}
