import { groupImportBody, groupRequest } from "@/lib/groups/http";
import { importGroup, parseGroupImport } from "@/lib/groups/import";
import { id } from "@/lib/groups/validation";

/** Save the rows a member reviewed. The dry run lives in `./preview`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return groupRequest(request, async (userId) =>
    importGroup(userId, id((await params).id), parseGroupImport(await groupImportBody(request))),
  );
}

export const maxDuration = 60;
