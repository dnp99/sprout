import { getSessionUser } from "@/lib/auth/currentUser";
import { saveBudgetPlan } from "@/lib/budget-plan/repository";
import { validateBudgetPlan } from "@/lib/budget-plan/validation";
import { badRequest, notFound, ok, serverError, unauthorized } from "@/lib/http";

/** Save the monthly plan (limit, category amounts, expected income) atomically. */
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const validation = validateBudgetPlan(await request.json().catch(() => null));
    if (!validation.ok) return badRequest("Invalid budget.", validation.errors);

    if (!(await saveBudgetPlan(user.id, validation.value)))
      return notFound("A category or income source no longer exists. Reload and try again.");
    return ok({ ok: true });
  } catch (error) {
    console.error("PATCH /api/budget failed:", error);
    return serverError();
  }
}
