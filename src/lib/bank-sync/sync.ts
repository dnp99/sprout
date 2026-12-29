import { and, asc, eq, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, bankConnections, bankTransactions, type BankConnectionRow } from "@/db/schema";
import { resolveMerchantCategories } from "@/lib/ingest/resolve";
import { bankSyncFor } from "./access";
import { fetchBalances } from "./balances";
import type { BankSyncConfig, PlaidCredentials } from "./config";
import { collapsePages, toEntry, toPending } from "./convert";
import { keepLogos, logosIn } from "./logos";
import { PlaidError } from "./plaid";
import { getTransactionsPage, type TransactionsPage } from "./plaid-api";
import { needsCategory } from "./ledger-rows";
import { saveSync, type SyncResult } from "./save";
import { decryptToken } from "./token-crypto";

/** Longer than a request may run (60 seconds), so a lock never expires under a
 *  sync that is still working, and a crashed one frees itself soon after. */
const LOCK_MS = 120_000;
const AI_TIMEOUT_MS = 15_000;
const MAX_RESTARTS = 3;

export interface SyncClaim {
  connection: BankConnectionRow;
  config: BankSyncConfig;
  /** The lock's own expiry, which also identifies whose lock it is. */
  lock: Date;
}

/**
 * Reserve a connection for syncing. "busy" when another sync holds it; null when
 * there is nothing to sync: unknown, accounts not chosen yet, or bank sync is off
 * for its owner (it then resumes from the saved position once it is on again).
 */
export async function claimSync(
  target: { id: string } | { itemId: string },
): Promise<SyncClaim | "busy" | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(bankConnections)
    .where(
      "id" in target
        ? eq(bankConnections.id, target.id)
        : eq(bankConnections.plaidItemId, target.itemId),
    );
  if (!row || row.status === "choosing") return null;
  const config = await bankSyncFor(row.userId);
  if (!config) return null;
  const now = new Date();
  const lock = new Date(now.getTime() + LOCK_MS);
  // The row is returned fresh: its cursor may have moved since the read above.
  const [connection] = await db
    .update(bankConnections)
    .set({ syncLockedUntil: lock })
    .where(
      and(
        eq(bankConnections.id, row.id),
        or(isNull(bankConnections.syncLockedUntil), lt(bankConnections.syncLockedUntil, now)),
      ),
    )
    .returning();
  return connection ? { connection, config, lock } : "busy";
}

/** Carry out a claimed sync and release it. Never throws: nobody is waiting for
 *  the answer, and the saved cursor means the next sync picks up where this one
 *  stopped. Returns whether it succeeded. */
export async function runSync({ connection, config, lock }: SyncClaim): Promise<boolean> {
  try {
    const token = decryptToken(connection, config.tokenKeys);
    const pages = await fetchChanges(config.plaid, token, connection.cursor);
    const [{ accountIds, ...result }, balances] = await Promise.all([
      prepare(connection, pages),
      fetchBalances(connection, config.plaid, token),
    ]);
    const saved = await saveSync(connection, lock, { ...result, balances });
    if (saved) {
      const logos = (from: TransactionsPage[]) =>
        logosIn(collapsePages(from).current.values(), accountIds, connection.startDate);
      await keepLogos(connection, logos(pages), async () =>
        logos(await fetchChanges(config.plaid, token, null)),
      );
    }
    return saved;
  } catch (error) {
    const code = error instanceof PlaidError ? error.code : "SYNC_FAILED";
    // By name and code only: a database error quotes the values of its query.
    console.error(
      "Bank sync failed:",
      code,
      error instanceof PlaidError
        ? (error.requestId ?? "")
        : error instanceof Error
          ? error.name
          : "",
    );
    await getDb()
      .update(bankConnections)
      .set({
        lastErrorCode: code,
        syncLockedUntil: null,
        updatedAt: new Date(),
        // The next sync that works sets it back to active.
        ...(code === "ITEM_LOGIN_REQUIRED" ? { status: "needs_reconnect" } : {}),
      })
      .where(and(eq(bankConnections.id, connection.id), eq(bankConnections.syncLockedUntil, lock)))
      .catch(() => console.error("A bank sync lock was left to expire."));
    return false;
  }
}

/** Sync one connection now, if it is free. */
export async function syncConnection(id: string): Promise<boolean> {
  const claim = await claimSync({ id });
  return claim && claim !== "busy" ? runSync(claim) : false;
}

/**
 * Sync every connection, starting none after `budgetMs`. Least recently attempted
 * go first, so ones left over (counted in `remaining`) are first next time and a
 * bank that keeps failing cannot hold up the rest.
 */
export async function syncAllConnections(
  budgetMs: number,
): Promise<{ synced: number; failed: number; skipped: number; remaining: number }> {
  const deadline = Date.now() + budgetMs;
  const rows = await getDb()
    .select({ id: bankConnections.id })
    .from(bankConnections)
    .where(ne(bankConnections.status, "choosing"))
    .orderBy(asc(bankConnections.updatedAt));
  const result = { synced: 0, failed: 0, skipped: 0, remaining: 0 };
  for (const [index, { id }] of rows.entries()) {
    if (Date.now() >= deadline) {
      result.remaining = rows.length - index;
      break;
    }
    const claim = await claimSync({ id });
    if (!claim || claim === "busy") result.skipped++;
    else if (await runSync(claim)) result.synced++;
    else result.failed++;
  }
  return result;
}

/** Every page since the cursor. If the data changes while we read, Plaid's rule is
 *  to discard the pages and start again from the first one's cursor. */
async function fetchChanges(
  credentials: PlaidCredentials,
  token: string,
  start: string | null,
): Promise<TransactionsPage[]> {
  for (let attempt = 1; ; attempt++) {
    const pages: TransactionsPage[] = [];
    let cursor = start;
    try {
      do {
        const page = await getTransactionsPage(credentials, token, cursor);
        pages.push(page);
        cursor = page.next_cursor || cursor;
      } while (pages.at(-1)!.has_more);
      return pages;
    } catch (error) {
      const moved =
        error instanceof PlaidError &&
        error.code === "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION";
      if (!moved || attempt > MAX_RESTARTS) throw error;
    }
  }
}

/** Convert and categorize before the database transaction opens, because AI can
 *  take seconds and must not hold locks meanwhile. */
async function prepare(
  connection: BankConnectionRow,
  pages: TransactionsPage[],
): Promise<Omit<SyncResult, "balances"> & { accountIds: Set<string | null> }> {
  const { current, removed } = collapsePages(pages);
  const linked = await getDb()
    .select({ id: accounts.id, plaidId: accounts.plaidAccountId, type: accounts.type })
    .from(accounts)
    .where(
      and(eq(accounts.userId, connection.userId), eq(accounts.bankConnectionId, connection.id)),
    );
  const accountByPlaidId = new Map(linked.map((account) => [account.plaidId, account]));

  const entries: SyncResult["entries"] = new Map();
  const pending: SyncResult["pending"] = [];
  for (const [id, plaid] of current) {
    // Plaid reports the whole sign-in, including accounts the person left out.
    const account = accountByPlaidId.get(plaid.account_id);
    const entry = account && toEntry(plaid, account.type === "credit");
    if (entry) entries.set(id, { ...entry, accountId: account.id });
    const waiting = account && toPending(plaid, account.type === "credit");
    if (waiting) pending.push({ ...waiting, accountId: account.id });
  }

  const known = await knownIds(connection.userId, [...entries.keys()]);
  const uncategorized = [...entries.values()].filter(
    (entry) =>
      needsCategory(entry) &&
      entry.occurredOn >= connection.startDate &&
      !known.has(entry.plaidTransactionId),
  );
  const categoryByMerchant = await resolveMerchantCategories(
    connection.userId,
    uncategorized.map((entry) => entry.merchant),
    { aiTimeoutMs: AI_TIMEOUT_MS },
  );
  const cursor = pages.at(-1)?.next_cursor || connection.cursor;
  const accountIds = new Set(accountByPlaidId.keys());
  return { entries, pending, removed, cursor, categoryByMerchant, accountIds };
}

/** Already recorded, so there is no category left to choose (or to pay AI for). */
async function knownIds(userId: string, plaidIds: string[]): Promise<Set<string>> {
  if (plaidIds.length === 0) return new Set();
  const rows = await getDb()
    .select({ id: bankTransactions.plaidTransactionId })
    .from(bankTransactions)
    .where(
      and(
        eq(bankTransactions.userId, userId),
        inArray(bankTransactions.plaidTransactionId, plaidIds),
      ),
    );
  return new Set(rows.map((row) => row.id));
}
