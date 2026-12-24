import { createLinkToken } from "@/lib/bank-sync/plaid-api";
import { bankSyncRoute } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

/** A short-lived token that opens Plaid's window for this person. */
export function POST(request: Request) {
  return bankSyncRoute("POST /api/bank-sync/link-token", async (user, config) => {
    const body = await request.json().catch(() => null);
    // Plaid has no Chinese interface, so those languages get English.
    const language = String(body?.locale ?? "").startsWith("fr") ? "fr" : "en";
    const linkToken = await createLinkToken(config.plaid, user.id, language, config.redirectUri);
    return ok({ linkToken });
  });
}
