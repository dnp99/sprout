import { disconnectBank } from "@/lib/bank-sync/connections";
import { bankRoute, connectionId } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** Disconnect a bank. Works with the feature switched off (`bankRoute`). */
export function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return bankRoute("DELETE /api/bank-sync/connections/[id]", async (user) => {
    await disconnectBank(user.id, await connectionId(params));
    return ok({ ok: true });
  });
}
