import { parseGroupImport } from "./import";
import { reviewRowsToGroupImport } from "./import-preview";
import { parseGroupImportPreview, previewGroupImport } from "./import-review";

/** Integration-test shortcut for accepting a file unchanged in Review: runs the
 *  real preview, then builds the final request exactly as the client does. */
export async function reviewedImport(
  userId: string,
  groupId: string,
  body: Record<string, unknown>,
) {
  const preview = await previewGroupImport(userId, groupId, parseGroupImportPreview(body));
  return parseGroupImport({
    rows: reviewRowsToGroupImport(preview.rows),
    skipped: preview.skipped,
    payerId: body.payerId,
    settlement: body.settlement,
    revision: body.revision,
    mutationId: body.mutationId,
  });
}
