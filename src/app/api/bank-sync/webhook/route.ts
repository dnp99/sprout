import { after } from "next/server";
import { bankSyncConfig } from "@/lib/bank-sync/config";
import { markExpiring } from "@/lib/bank-sync/reconnect";
import { claimSync, runSync } from "@/lib/bank-sync/sync";
import { verifyPlaidWebhook } from "@/lib/bank-sync/webhook";
import { ok, serverError } from "@/lib/http";
import { dispatchNotifications } from "@/lib/notifications/delivery";

export const maxDuration = 60;

/** A sign-in that broke or was repaired is confirmed by syncing, which records
 *  whichever is true by then. A late or repeated notice therefore does no harm. */
const SYNC_ON = new Set([
  "TRANSACTIONS:SYNC_UPDATES_AVAILABLE",
  "ITEM:ERROR",
  "ITEM:LOGIN_REPAIRED",
]);
/** The bank ends access in about a week. Plaid uses the first in Canada. */
const ENDING_SOON = new Set(["ITEM:PENDING_DISCONNECT", "ITEM:PENDING_EXPIRATION"]);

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
    const itemId = event?.item_id;
    const news = `${event?.webhook_type}:${event?.webhook_code}`;
    if (typeof itemId !== "string") return ok({ ok: true });
    if (ENDING_SOON.has(news)) {
      await markExpiring(itemId);
      return ok({ ok: true });
    }
    if (!SYNC_ON.has(news)) return ok({ ok: true });

    const claim = await claimSync({ itemId });
    // The running sync may have read past this news already, so have Plaid repeat it.
    if (claim === "busy")
      return Response.json(
        { error: "Already syncing" },
        { status: 503, headers: { "Retry-After": "60" } },
      );
    if (claim)
      after(async () => {
        if (!(await runSync(claim))) return;
        // The hourly job sends whatever this does not.
        await dispatchNotifications().catch(() =>
          console.error("Bank notifications were left for the scheduled job."),
        );
      });
    return ok({ ok: true });
  } catch (error) {
    console.error("Plaid webhook failed:", error instanceof Error ? error.name : "unknown error");
    return serverError();
  }
}
