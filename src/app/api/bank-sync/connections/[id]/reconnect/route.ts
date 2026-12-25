import { after } from "next/server";
import { createReconnectToken, finishReconnect } from "@/lib/bank-sync/reconnect";
import { bankSyncRoute, idParam, linkLanguage } from "@/lib/bank-sync/route";
import { syncConnection } from "@/lib/bank-sync/sync";
import { ok } from "@/lib/http";

// Covers the sync that runs after the response.
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

/** A short-lived token that opens Plaid's window to sign in to this bank again. */
export function POST(request: Request, { params }: Context) {
  return bankSyncRoute("POST /api/bank-sync/connections/[id]/reconnect", async (user, config) => {
    const id = await idParam(params);
    const language = await linkLanguage(request);
    return ok({ linkToken: await createReconnectToken(config, user.id, id, language) });
  });
}

/** The sign-in is done: resume syncing, and fetch what was missed meanwhile. */
export function PUT(_request: Request, { params }: Context) {
  return bankSyncRoute("PUT /api/bank-sync/connections/[id]/reconnect", async (user, config) => {
    const id = await idParam(params);
    await finishReconnect(config, user.id, id);
    after(() => syncConnection(id));
    return ok({ ok: true });
  });
}
