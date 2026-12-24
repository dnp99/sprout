import type { PlaidCredentials } from "./config";
import { plaidRequest } from "./plaid";

/** The Plaid endpoints Sprout uses, reduced to the fields it reads. */

/** Fixed when a bank is connected and impossible to raise later, so it also
 *  limits how far back someone can start. */
export const HISTORY_DAYS = 90;

export async function createLinkToken(
  credentials: PlaidCredentials,
  userId: string,
  language: "en" | "fr",
  redirectUri: string | null,
): Promise<string> {
  const { link_token } = await plaidRequest<{ link_token: string }>(
    credentials,
    "/link/token/create",
    {
      client_name: "Sprout",
      language,
      country_codes: ["CA"],
      // Plaid asks for no personal information here; the id means nothing to them.
      user: { client_user_id: userId },
      products: ["transactions"],
      transactions: { days_requested: HISTORY_DAYS },
      ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    },
  );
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
  balances: { iso_currency_code: string | null };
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
