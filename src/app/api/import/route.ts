import { getSessionUser } from "@/lib/auth/currentUser";
import { badRequest, ok, serverError, unauthorized } from "@/lib/http";
import { validateEditedRows } from "@/lib/import/edited-rows";
import { loadOwnedImportIds, persistResolvedRows } from "@/lib/import/run";

/** Final step of the import stepper: persist the rows the user reviewed and
 *  edited. Unlike the old CSV-in-one-shot route, the server no longer re-derives
 *  from the CSV — the client sends the confirmed rows, so this is a fresh trust
 *  boundary. Every row is hard-validated (owned category/income source, bounded
 *  integer-cent amounts, valid dates, field caps, row-count cap) before any
 *  write. Dry-run resolution + AI live in `POST /api/import/preview`. */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);

    const { categoryIds, incomeSourceIds } = await loadOwnedImportIds(user.id);
    const result = validateEditedRows(body, categoryIds, incomeSourceIds);
    if (!result.ok) return badRequest("Some rows could not be imported.", result.errors);

    const summary = await persistResolvedRows(user.id, result.rows, result.merchantRules);
    return ok(summary);
  } catch (error) {
    console.error("POST /api/import failed:", error);
    return serverError("Import failed.");
  }
}
