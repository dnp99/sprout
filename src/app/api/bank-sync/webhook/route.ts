import { after } from "next/server";
import { bankSyncConfig } from "@/lib/bank-sync/config";
import { claimSync, runSync } from "@/lib/bank-sync/sync";
import { verifyPlaidWebhook } from "@/lib/bank-sync/webhook";
import { ok, serverError } from "@/lib/http";

export const maxDuration = 60;

/**
 * Plaid tells us a bank has news. Public, so nothing happens before the signature
 * is checked, and the body only says which connection to look at: the transactions
 * themselves are always fetched from Plaid.
 *
 * Plaid wants an answer within 10 seconds, so the sync runs after the response.
 * It retries on 5xx but not on other 4xx, which is what the statuses rely on.
 */
export async function POST(request: Request) {
  try {
    const config = bankSyncConfig();
    const body = await request.text();
    const signature = request.headers.get("plaid-verification");
    if (!config || !(await verifyPlaidWebhook(config.plaid, signature, body)))
      return Response.json({ error: "Forbidden" }, { status: 403 });

    const event = JSON.parse(body);
    if (
      event?.webhook_type !== "TRANSACTIONS" ||
      event.webhook_code !== "SYNC_UPDATES_AVAILABLE" ||
      typeof event.item_id !== "string"
    )
      return ok({ ok: true });

    const claim = await claimSync({ itemId: event.item_id });
    // The running sync may have read past this news already, so have Plaid repeat it.
    if (claim === "busy")
      return Response.json(
        { error: "Already syncing" },
        { status: 503, headers: { "Retry-After": "60" } },
      );
    if (claim) after(() => runSync(claim));
    return ok({ ok: true });
  } catch (error) {
    console.error("Plaid webhook failed:", error instanceof Error ? error.name : "unknown error");
    return serverError();
  }
}
