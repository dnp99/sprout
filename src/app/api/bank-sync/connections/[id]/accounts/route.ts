import { accountOptions, finishConnection } from "@/lib/bank-sync/connections";
import { bankSyncRoute, connectionId } from "@/lib/bank-sync/route";
import { ok } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

/** The accounts this bank sign-in offers, and the allowed start dates. */
export function GET(_request: Request, { params }: Context) {
  return bankSyncRoute("GET /api/bank-sync/connections/[id]/accounts", async (user, config) =>
    ok(await accountOptions(config, user.id, await connectionId(params))),
  );
}

/** Save the chosen accounts and start date. */
export function POST(request: Request, { params }: Context) {
  return bankSyncRoute("POST /api/bank-sync/connections/[id]/accounts", async (user, config) => {
    const body = await request.json().catch(() => null);
    await finishConnection(config, user.id, await connectionId(params), {
      accountIds: body?.accountIds,
      startDate: body?.startDate,
    });
    return ok({ ok: true });
  });
}
