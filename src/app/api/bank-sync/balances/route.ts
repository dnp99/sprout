import { acceptBalances } from "@/lib/bank-sync/balances";
import { bankSyncRoute } from "@/lib/bank-sync/route";
import { syncConnection } from "@/lib/bank-sync/sync";
import { ok } from "@/lib/http";

// The person waits for the syncs, so the balances are there when this answers.
export const maxDuration = 60;

/** They agreed to balances for banks connected before Sprout saved them. A bank that
 *  cannot sync right now gets its balances from the next sync that works. */
export function POST() {
  return bankSyncRoute("POST /api/bank-sync/balances", async (user) => {
    const ids = await acceptBalances(user.id);
    await Promise.all(ids.map((id) => syncConnection(id)));
    return ok({ ok: true });
  });
}
