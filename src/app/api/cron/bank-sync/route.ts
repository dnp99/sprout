import { expireUnfinishedConnections, processRevocations } from "@/lib/bank-sync/revocations";
import { isCronRequest } from "@/lib/cron";
import { ok, serverError, unauthorized } from "@/lib/http";

export const maxDuration = 60;

/** Daily upkeep: end abandoned sign-ins and retry access that Plaid did not
 *  confirm as revoked. Runs whatever the feature flag says. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return unauthorized();
  try {
    const expired = await expireUnfinishedConnections();
    return ok({ expired, ...(await processRevocations()) });
  } catch (error) {
    console.error("Bank sync job failed:", error instanceof Error ? error.name : "unknown error");
    return serverError("Bank sync job failed.");
  }
}
