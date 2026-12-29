import { getSessionUser } from "@/lib/auth/currentUser";
import { requestedMonth } from "@/lib/budget-plan/history";
import { saveBudgetPlan } from "@/lib/budget-plan/repository";
import { validateBudgetPlan } from "@/lib/budget-plan/validation";
import { badRequest, notFound, ok, serverError, unauthorized } from "@/lib/http";

/** Save the plan (limit, category amounts, expected income) atomically, from `month` onward. */
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);
    const month = requestedMonth(body);
    if (!month) return badRequest("Choose this month or an earlier one.");
    const validation = validateBudgetPlan(body);
    if (!validation.ok) return badRequest("Invalid budget.", validation.errors);

    if (!(await saveBudgetPlan(user.id, validation.value, month)))
      return notFound("A category or income source no longer exists. Reload and try again.");
    return ok({ ok: true });
  } catch (error) {
    console.error("PATCH /api/budget failed:", error);
    return serverError();
  }
}
