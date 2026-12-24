import { bankSyncFor } from "@/lib/bank-sync/access";
import { listConnections } from "@/lib/bank-sync/connections";
import { bankRoute } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** Whether the person may connect a bank, and the banks they have. Answers for
 *  everyone, so someone can still disconnect after the feature is switched off. */
export function GET() {
  return bankRoute("GET /api/bank-sync", async (user) => {
    const connections = await listConnections(user.id);
    const config = await bankSyncFor(user.id).catch((error: unknown) => {
      // A broken setting must not hide the way to disconnect.
      console.error("Bank sync is misconfigured:", error instanceof Error ? error.message : "");
      return null;
    });
    return ok({ enabled: !!config, connections });
  });
}
