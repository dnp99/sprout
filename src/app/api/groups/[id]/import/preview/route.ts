import { groupImportBody, groupRequest } from "@/lib/groups/http";
import { parseGroupImportPreview, previewGroupImport } from "@/lib/groups/import-review";
import { id } from "@/lib/groups/validation";

/** Dry-run a group CSV: resolve categories (with optional AI) and flag rows that
 *  are already imported, writing nothing. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return groupRequest(request, async (userId) =>
    previewGroupImport(
      userId,
      id((await params).id),
      parseGroupImportPreview(await groupImportBody(request)),
    ),
  );
}

export const maxDuration = 60;
