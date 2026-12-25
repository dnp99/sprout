import { after } from "next/server";
import { accountOptions, finishConnection } from "@/lib/bank-sync/connections";
import { bankSyncRoute, connectionId } from "@/lib/bank-sync/route";
import { syncConnection } from "@/lib/bank-sync/sync";
import { ok } from "@/lib/http";

// Covers the first sync, which runs after the response.
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

/** The accounts this bank sign-in offers, and the allowed start dates. */
export function GET(_request: Request, { params }: Context) {
  return bankSyncRoute("GET /api/bank-sync/connections/[id]/accounts", async (user, config) =>
    ok(await accountOptions(config, user.id, await connectionId(params))),
  );
}

/** Save the chosen accounts and start date, then fetch what the bank has. */
export function POST(request: Request, { params }: Context) {
  return bankSyncRoute("POST /api/bank-sync/connections/[id]/accounts", async (user, config) => {
    const body = await request.json().catch(() => null);
    const id = await connectionId(params);
    await finishConnection(config, user.id, id, {
      accountIds: body?.accountIds,
      startDate: body?.startDate,
    });
    // Also needed for later news: Plaid sends no webhooks until the first sync.
    after(() => syncConnection(id));
    return ok({ ok: true });
  });
}
