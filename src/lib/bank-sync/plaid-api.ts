import type { JWK } from "jose";
import type { BankSyncConfig, PlaidCredentials } from "./config";
import { plaidRequest } from "./plaid";

/** The Plaid endpoints Sprout uses, reduced to the fields it reads. */

/** Fixed when a bank is connected and impossible to raise later, so it also
 *  limits how far back someone can start. */
export const HISTORY_DAYS = 90;

/** With `accessToken`, Plaid signs in to that existing connection again; what it may
 *  fetch was settled when it was made, and Plaid rejects products here. */
export async function createLinkToken(
  { plaid, redirectUri, webhookUrl }: BankSyncConfig,
  userId: string,
  language: "en" | "fr",
  accessToken?: string,
): Promise<string> {
  const { link_token } = await plaidRequest<{ link_token: string }>(plaid, "/link/token/create", {
    client_name: "Sprout",
    language,
    country_codes: ["CA"],
    // Plaid asks for no personal information here; the id means nothing to them.
    user: { client_user_id: userId },
    ...(accessToken
      ? { access_token: accessToken }
      : { products: ["transactions"], transactions: { days_requested: HISTORY_DAYS } }),
    ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    ...(webhookUrl ? { webhook: webhookUrl } : {}),
  });
  return link_token;
}

export async function exchangePublicToken(
  credentials: PlaidCredentials,
  publicToken: string,
): Promise<{ accessToken: string; itemId: string }> {
  const result = await plaidRequest<{ access_token: string; item_id: string }>(
    credentials,
    "/item/public_token/exchange",
    { public_token: publicToken },
  );
  return { accessToken: result.access_token, itemId: result.item_id };
}

export interface PlaidAccount {
  account_id: string;
  name: string;
  mask: string | null;
  type: string;
  /** "checking", "savings" and so on. Null when the bank does not say. */
  subtype: string | null;
  /** Cached by Plaid, usually from the last day. Null when the bank gives none. */
  balances: { current?: number | null; iso_currency_code: string | null };
}

export async function getAccounts(
  credentials: PlaidCredentials,
  accessToken: string,
): Promise<{ accounts: PlaidAccount[]; institutionName: string | null }> {
  const result = await plaidRequest<{
    accounts: PlaidAccount[];
    item: { institution_name?: string | null };
  }>(credentials, "/accounts/get", { access_token: accessToken });
  return { accounts: result.accounts, institutionName: result.item.institution_name ?? null };
}

/** Ends Plaid's access to the bank and, on a paid plan, its monthly charge. */
export async function removeItem(
  credentials: PlaidCredentials,
  accessToken: string,
): Promise<void> {
  await plaidRequest(credentials, "/item/remove", { access_token: accessToken });
}

/** Amounts are decimals where positive means money left the account. */
export interface PlaidTransaction {
  transaction_id: string;
  account_id: string;
  amount: number;
  iso_currency_code: string | null;
  /** When the bank posted it. */
  date: string;
  /** When the purchase was made, if the bank says. */
  authorized_date: string | null;
  name: string;
  merchant_name: string | null;
  /** A 100×100 PNG on Plaid's servers, for stores it knows. */
  logo_url?: string | null;
  pending: boolean;
  personal_finance_category: { primary: string; detailed: string } | null;
}

export interface TransactionsPage {
  added: PlaidTransaction[];
  modified: PlaidTransaction[];
  removed: { transaction_id: string }[];
  has_more: boolean;
  /** Empty while Plaid is still preparing a new connection. */
  next_cursor: string;
}

/** One page of what changed since `cursor`; null starts from the beginning. */
export async function getTransactionsPage(
  credentials: PlaidCredentials,
  accessToken: string,
  cursor: string | null,
): Promise<TransactionsPage> {
  return plaidRequest(credentials, "/transactions/sync", {
    access_token: accessToken,
    ...(cursor ? { cursor } : {}),
    count: 500,
  });
}

/** The public key that signed a webhook. */
export async function getWebhookKey(
  credentials: PlaidCredentials,
  keyId: string,
): Promise<JWK & { expired_at: number | null }> {
  const { key } = await plaidRequest<{ key: JWK & { expired_at: number | null } }>(
    credentials,
    "/webhook_verification_key/get",
    { key_id: keyId },
  );
  return key;
}
