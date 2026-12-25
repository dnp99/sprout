import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bankConnections } from "@/db/schema";
import type { BankSyncConfig } from "./config";
import { BankSyncError, ownConnection } from "./connections";
import { createLinkToken, getAccounts } from "./plaid-api";
import { decryptToken } from "./token-crypto";

/**
 * Signing in to a connected bank again. Plaid keeps the same access token, so the
 * connection, its accounts and its saved sync position all carry on, and there is
 * nothing to exchange or store.
 */

/** A token that opens Plaid's window straight at this bank. */
export async function createReconnectToken(
  config: BankSyncConfig,
  userId: string,
  connectionId: string,
  language: "en" | "fr",
): Promise<string> {
  const row = await loadFinished(userId, connectionId);
  return createLinkToken(config, userId, language, decryptToken(row, config.tokenKeys));
}

/** Called when Plaid's window reports success. Plaid is asked as well, because the
 *  browser's word alone would hide a bank that still needs signing in to. */
export async function finishReconnect(
  config: BankSyncConfig,
  userId: string,
  connectionId: string,
): Promise<void> {
  const row = await loadFinished(userId, connectionId);
  await getAccounts(config.plaid, decryptToken(row, config.tokenKeys));
  await getDb()
    .update(bankConnections)
    .set({ status: "active", lastErrorCode: null, updatedAt: new Date() })
    .where(eq(bankConnections.id, row.id));
}

/** Plaid says the bank will end access in about a week. Syncing works until then,
 *  so this only lets the person renew it early. */
export async function markExpiring(itemId: string): Promise<void> {
  await getDb()
    .update(bankConnections)
    .set({ status: "expiring", updatedAt: new Date() })
    .where(and(eq(bankConnections.plaidItemId, itemId), eq(bankConnections.status, "active")));
}

async function loadFinished(userId: string, connectionId: string) {
  const row = await ownConnection(userId, connectionId);
  if (row.status === "choosing") throw new BankSyncError("Finish setting up this bank first.", 409);
  return row;
}
