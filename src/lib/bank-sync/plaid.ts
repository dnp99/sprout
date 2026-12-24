import type { PlaidCredentials } from "./config";

/**
 * A small Plaid client. We call few endpoints, and Plaid's own SDK attaches the
 * whole request, secret and access token included, to the errors it throws,
 * which would put them one careless log line away from exposure.
 */

const HOSTS = {
  sandbox: "https://sandbox.plaid.com",
  production: "https://production.plaid.com",
} as const;

// Pinned so a Plaid release cannot change response shapes underneath us.
const API_VERSION = "2020-09-14";
const TIMEOUT_MS = 20_000;

/** Safe to log: carries Plaid's codes and request id, never the request itself. */
export class PlaidError extends Error {
  constructor(
    readonly path: string,
    /** Plaid's `error_code`, or `NETWORK_ERROR` / `INVALID_RESPONSE`. */
    readonly code: string,
    readonly type: string | null = null,
    readonly status: number | null = null,
    /** What Plaid support asks for when investigating a failure. */
    readonly requestId: string | null = null,
  ) {
    super(`Plaid ${path} failed: ${code}`);
    this.name = "PlaidError";
  }
}

export async function plaidRequest<T>(
  credentials: PlaidCredentials,
  path: `/${string}`,
  body: Record<string, unknown> = {},
): Promise<T> {
  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(`${HOSTS[credentials.environment]}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "plaid-version": API_VERSION,
        "plaid-client-id": credentials.clientId,
        "plaid-secret": credentials.secret,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PlaidError(path, "NETWORK_ERROR");
  }
  try {
    payload = await response.json();
  } catch {
    throw new PlaidError(path, "INVALID_RESPONSE", null, response.status);
  }
  if (!response.ok) {
    const error = (payload ?? {}) as Record<string, unknown>;
    throw new PlaidError(
      path,
      text(error.error_code) ?? "UNKNOWN_ERROR",
      text(error.error_type),
      response.status,
      text(error.request_id),
    );
  }
  return payload as T;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}
