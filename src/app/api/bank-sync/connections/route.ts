import { startConnection } from "@/lib/bank-sync/connections";
import { bankSyncRoute } from "@/lib/bank-sync/route";
import { badRequest, ok } from "@/lib/http";

/** Store a finished Plaid sign-in. The browser's one-time token is exchanged here;
 *  the lasting access token never leaves the server. */
export function POST(request: Request) {
  return bankSyncRoute("POST /api/bank-sync/connections", async (user, config) => {
    const body = await request.json().catch(() => null);
    const publicToken = body?.publicToken;
    if (typeof publicToken !== "string" || !publicToken || publicToken.length > 500)
      return badRequest("A bank sign-in is required.");
    return ok(await startConnection(config, user.id, publicToken, body.balances === true), {
      status: 201,
    });
  });
}
