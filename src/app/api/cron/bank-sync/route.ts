import { expireUnfinishedConnections, processRevocations } from "@/lib/bank-sync/revocations";
import { syncAllConnections } from "@/lib/bank-sync/sync";
import { isCronRequest } from "@/lib/cron";
import { ok, serverError, unauthorized } from "@/lib/http";

export const maxDuration = 60;
/** Leaves the last sync started enough time to finish. */
const SYNC_BUDGET_MS = 25_000;

/** Daily upkeep: end abandoned sign-ins and retry access that Plaid did not
 *  confirm as revoked, whatever the feature flag says. Then sync every bank, since
 *  a webhook can be missed. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return unauthorized();
  try {
    const expired = await expireUnfinishedConnections();
    const revocations = await processRevocations();
    return ok({ expired, ...revocations, sync: await syncAllConnections(SYNC_BUDGET_MS) });
  } catch (error) {
    console.error("Bank sync job failed:", error instanceof Error ? error.name : "unknown error");
    return serverError("Bank sync job failed.");
  }
}
