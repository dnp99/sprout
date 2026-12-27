import { getSessionUser } from "@/lib/auth/currentUser";
import { notFound, serverError, unauthorized } from "@/lib/http";
import type { User } from "@/lib/types";
import { bankSyncFor } from "./access";
import type { BankSyncConfig } from "./config";
import { BankSyncError } from "./connections";
import { PlaidError } from "./plaid";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

/** Sign-in and error handling shared by every bank sync route. Unexpected errors
 *  are logged by name only: a database error quotes the values of its query. */
export async function bankRoute(
  label: string,
  handle: (user: User) => Promise<Response>,
): Promise<Response> {
  try {
    const user = await getSessionUser();
    return user ? await handle(user) : unauthorized();
  } catch (error) {
    if (error instanceof BankSyncError)
      return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof PlaidError) {
      console.error(`${label}: ${error.message}`, error.requestId ?? "");
      return Response.json(
        { error: "The bank service isn't responding.", code: error.code },
        { status: 502 },
      );
    }
    console.error(`${label} failed:`, error instanceof Error ? error.name : "unknown error");
    return serverError();
  }
}

/** As above, for anything that connects or syncs. People without the feature get
 *  404, so the beta is not revealed. */
export function bankSyncRoute(
  label: string,
  handle: (user: User, config: BankSyncConfig) => Promise<Response>,
): Promise<Response> {
  return bankRoute(label, async (user) => {
    const config = await bankSyncFor(user.id);
    return config ? handle(user, config) : notFound();
  });
}

/** Plaid has no Chinese interface, so those languages get English. */
export async function linkLanguage(request: Request): Promise<"en" | "fr"> {
  const body = await request.json().catch(() => null);
  return String(body?.locale ?? "").startsWith("fr") ? "fr" : "en";
}

/** The id from the path, refused before a malformed one becomes a database error. */
export async function idParam(params: Promise<{ id: string }>): Promise<string> {
  const { id } = await params;
  if (!isUuid(id)) throw new BankSyncError("Not found.", 404);
  return id;
}
