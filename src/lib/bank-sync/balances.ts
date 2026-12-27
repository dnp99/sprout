import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, bankConnections, type BankConnectionRow } from "@/db/schema";
import type { PlaidCredentials } from "./config";
import { MAX_CENTS } from "./convert";
import { getAccounts, type PlaidAccount } from "./plaid-api";
import type { Transaction } from "./revocations";

/**
 * Account balances, saved only once the person has agreed to it. For information
 * only: nothing outside the Accounts page may read them (docs/bank-sync.md).
 */

/** By Plaid account id. Null when the bank gave no usable balance. */
export type Balances = Map<string, number | null>;

/** Cents as the bank states them: money in a bank account, or money owed on a card.
 *  Unlike transaction amounts, Plaid's sign is kept. */
export function toBalanceCents({ balances }: PlaidAccount): number | null {
  const { current, iso_currency_code } = balances;
  if (typeof current !== "number" || iso_currency_code !== "CAD") return null;
  const cents = Math.round(current * 100);
  // `|| 0` turns -0 into 0.
  return Math.abs(cents) <= MAX_CENTS ? cents || 0 : null;
}

/**
 * What to save with this sync, or null when the person has not agreed. Asked for
 * separately (it is free) because a transactions reply leaves out accounts with
 * nothing new. A failure must not hold back purchases, so it leaves balances unknown
 * rather than keeping old ones under the new sync's date.
 */
export async function fetchBalances(
  connection: Pick<BankConnectionRow, "balancesAcceptedAt">,
  credentials: PlaidCredentials,
  token: string,
): Promise<Balances | null> {
  if (!connection.balancesAcceptedAt) return null;
  try {
    const result = await getAccounts(credentials, token);
    return new Map(result.accounts.map((a) => [a.account_id, toBalanceCents(a)]));
  } catch {
    console.error("Bank balances could not be read.");
    return new Map();
  }
}

/** Part of the sync's own database transaction, so `last_synced_at` is their date. */
export async function saveBalances(tx: Transaction, connectionId: string, balances: Balances) {
  const linked = await tx
    .select({ id: accounts.id, plaidId: accounts.plaidAccountId })
    .from(accounts)
    .where(eq(accounts.bankConnectionId, connectionId));
  for (const { id, plaidId } of linked)
    await tx
      .update(accounts)
      .set({ currentBalanceCents: balances.get(plaidId ?? "") ?? null })
      .where(eq(accounts.id, id));
}

/** Record that they agreed, for every bank they have. Returns those that can sync now. */
export async function acceptBalances(userId: string): Promise<string[]> {
  const rows = await getDb()
    .update(bankConnections)
    .set({ balancesAcceptedAt: new Date() })
    .where(and(eq(bankConnections.userId, userId), isNull(bankConnections.balancesAcceptedAt)))
    .returning({ id: bankConnections.id, status: bankConnections.status });
  return rows
    .filter(({ status }) => status === "active" || status === "expiring")
    .map(({ id }) => id);
}
