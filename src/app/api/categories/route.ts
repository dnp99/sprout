import { getSessionUser } from "@/lib/auth/currentUser";
import { requestedMonth } from "@/lib/budget-plan/history";
import { createCategory } from "@/lib/categories/repository";
import { validateCategory } from "@/lib/categories/validation";
import { badRequest, ok, serverError, unauthorized } from "@/lib/http";
import { GroupError } from "@/lib/groups/validation";

/** Create a spending category. */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);
    const month = requestedMonth(body);
    if (!month) return badRequest("Choose this month or an earlier one.");
    const validation = validateCategory(body);
    if (!validation.ok) return badRequest("Invalid category.", validation.errors);

    const category = await createCategory(user.id, validation.value, month);
    return ok({ category }, { status: 201 });
  } catch (error) {
    if (error instanceof GroupError) return badRequest(error.message);
    console.error("POST /api/categories failed:", error);
    return serverError();
  }
}
