import { createHash, timingSafeEqual } from "node:crypto";
import { errors, importJWK, jwtVerify } from "jose";
import type { PlaidCredentials } from "./config";
import { PlaidError } from "./plaid";
import { getWebhookKey } from "./plaid-api";

/** Plaid signs with a handful of keys, so each is fetched about once an hour. */
const KEY_TTL_MS = 60 * 60 * 1000;
const MAX_KEYS = 20;
const UNKNOWN_KEY = "INVALID_WEBHOOK_VERIFICATION_KEY_ID";
const keys = new Map<string, { key: Awaited<ReturnType<typeof importJWK>>; until: number }>();

class RefusedKey extends Error {}

/**
 * Whether a webhook really came from Plaid, unaltered, within the last five
 * minutes. `rawBody` must be the body exactly as received: the signature covers a
 * hash of its bytes, and parsing then re-encoding changes them.
 *
 * Throws only when Plaid could not be asked for its key, so the caller can answer
 * with an error that makes Plaid send the webhook again.
 */
export async function verifyPlaidWebhook(
  credentials: PlaidCredentials,
  signature: string | null,
  rawBody: string,
): Promise<boolean> {
  if (!signature) return false;
  try {
    const { payload } = await jwtVerify(signature, ({ kid }) => signingKey(credentials, kid), {
      // Fixed here rather than read from the token, which could name a weaker one.
      algorithms: ["ES256"],
      maxTokenAge: "5 minutes",
    });
    const expected = Buffer.from(String(payload.request_body_sha256));
    const actual = Buffer.from(createHash("sha256").update(rawBody).digest("hex"));
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch (error) {
    if (error instanceof errors.JOSEError || error instanceof RefusedKey) return false;
    throw error;
  }
}

async function signingKey(credentials: PlaidCredentials, keyId: string | undefined) {
  if (!keyId) throw new RefusedKey();
  const cached = keys.get(keyId);
  if (cached && cached.until > Date.now()) return cached.key;
  const jwk = await getWebhookKey(credentials, keyId).catch((error: unknown) => {
    // Plaid does not know this key: a forgery, unlike Plaid being unreachable
    // or refusing our own credentials.
    if (error instanceof PlaidError && error.code === UNKNOWN_KEY) throw new RefusedKey();
    throw error;
  });
  if (jwk.expired_at) throw new RefusedKey();
  const key = await importJWK(jwk, "ES256");
  if (keys.size >= MAX_KEYS) keys.clear();
  keys.set(keyId, { key, until: Date.now() + KEY_TTL_MS });
  return key;
}
