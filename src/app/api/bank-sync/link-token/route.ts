import { createLinkToken } from "@/lib/bank-sync/plaid-api";
import { bankSyncRoute, linkLanguage } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** A short-lived token that opens Plaid's window for this person. */
export function POST(request: Request) {
  return bankSyncRoute("POST /api/bank-sync/link-token", async (user, config) => {
    const linkToken = await createLinkToken(config, user.id, await linkLanguage(request));
    return ok({ linkToken });
  });
}
