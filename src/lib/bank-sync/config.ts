import { parseTokenKeys, type TokenKeyring } from "./token-crypto";

export type PlaidEnvironment = "sandbox" | "production";

export interface PlaidCredentials {
  clientId: string;
  secret: string;
  environment: PlaidEnvironment;
}

export interface BankSyncConfig {
  plaid: PlaidCredentials;
  tokenKeys: TokenKeyring;
}

/**
 * Server-only bank sync settings, or null when any is missing, in which case the
 * feature does not exist for anyone. A value that is present but wrong throws, so
 * a typo is noticed rather than looking like the feature is switched off.
 */
export function bankSyncConfig(): BankSyncConfig | null {
  const clientId = process.env.PLAID_CLIENT_ID;
  const secret = process.env.PLAID_SECRET;
  const environment = process.env.PLAID_ENV;
  const tokenKeys = process.env.BANK_TOKEN_KEYS;
  if (!clientId || !secret || !environment || !tokenKeys) return null;
  if (environment !== "sandbox" && environment !== "production") {
    throw new Error("PLAID_ENV must be sandbox or production");
  }
  // Plaid's Trial plan allows ten real connections ever, and removing one does
  // not free its slot, so development must never be able to use one up.
  if (environment === "production" && process.env.NODE_ENV !== "production") {
    throw new Error("Local development must use the Plaid sandbox");
  }
  return { plaid: { clientId, secret, environment }, tokenKeys: parseTokenKeys(tokenKeys) };
}
