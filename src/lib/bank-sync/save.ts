import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { bankConnections, bankTransactions, categories, transactions, users } from "@/db/schema";
import { ledgerDay } from "@/lib/calendar";
import { merchantKey } from "@/lib/import/normalize";
import { isEdited, onRemoved, reviseLedger } from "./changes";
import type { BankEntry } from "./convert";
import type { Transaction } from "./revocations";

/** Rows per statement, well under PostgreSQL's parameter limit. */
const BATCH = 500;

export interface SyncResult {
  /** Keyed by Plaid id, with the Sprout account each belongs to. */
  entries: Map<string, BankEntry & { accountId: string }>;
  removed: Set<string>;
  cursor: string | null;
  /** Suggested categories, keyed by `merchantKey`. */
  categoryByMerchant: ReadonlyMap<string, string>;
}

/**
 * Write one sync: every change and the new cursor together, so a crash repeats
 * the sync instead of skipping data. `lock` must still be ours, otherwise another
 * sync took over and this one's cursor is out of date. Returns false when the
 * lock was lost or the bank was disconnected meanwhile; nothing is written then.
 */
export async function saveSync(
  connection: { id: string; userId: string; startDate: string },
  lock: Date,
  result: SyncResult,
): Promise<boolean> {
  const { userId } = connection;
  return getDb().transaction(async (tx) => {
    // Same order as account deletion (person, then connection) to avoid deadlock.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("key share");
    const now = new Date();
    const [held] = await tx
      .update(bankConnections)
      .set({
        cursor: result.cursor,
        status: "active",
        lastSyncedAt: now,
        lastErrorCode: null,
        syncLockedUntil: null,
        updatedAt: now,
      })
      .where(and(eq(bankConnections.id, connection.id), eq(bankConnections.syncLockedUntil, lock)))
      .returning({ id: bankConnections.id });
    if (!held) return false;

    const known = await loadKnown(tx, userId, [...result.entries.keys(), ...result.removed]);
    const added: (BankEntry & { accountId: string })[] = [];
    for (const [id, entry] of result.entries) {
      const row = known.get(id);
      if (row) await applyChange(tx, row, entry, now);
      // The person starts on a chosen day and has recorded what came before it.
      else if (entry.occurredOn >= connection.startDate) added.push(entry);
    }
    await applyRemovals(
      tx,
      [...result.removed].flatMap((id) => known.get(id) ?? []),
      now,
    );
    await insertAdded(tx, userId, added, result.categoryByMerchant, now);
    return true;
  });
}

type Known = Awaited<ReturnType<typeof loadKnown>> extends Map<string, infer Row> ? Row : never;

/** Bank records we already hold, with their ledger rows locked against edits. */
async function loadKnown(tx: Transaction, userId: string, plaidIds: string[]) {
  const records: (typeof bankTransactions.$inferSelect)[] = [];
  for (const ids of batches(plaidIds))
    records.push(
      ...(await tx
        .select()
        .from(bankTransactions)
        .where(
          and(
            eq(bankTransactions.userId, userId),
            inArray(bankTransactions.plaidTransactionId, ids),
          ),
        )),
    );
  const ledger = new Map<string, typeof transactions.$inferSelect>();
  for (const ids of batches(records.flatMap((record) => record.transactionId ?? []))) {
    const rows = await tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, ids)))
      .orderBy(transactions.id)
      .for("update");
    for (const row of rows) ledger.set(row.id, row);
  }
  return new Map(
    records.map((record) => [
      record.plaidTransactionId,
      { record, ledger: ledger.get(record.transactionId ?? "") ?? null },
    ]),
  );
}

async function applyChange(tx: Transaction, { record, ledger }: Known, next: BankEntry, now: Date) {
  const revision = ledger && reviseLedger(record, ledger, next);
  if (ledger && revision)
    await tx
      .update(transactions)
      .set({ ...revision, updatedAt: now })
      .where(eq(transactions.id, ledger.id));
  await tx
    .update(bankTransactions)
    .set({
      merchant: next.merchant,
      amountCents: next.amountCents,
      occurredOn: next.occurredOn,
      // Matching timestamps mean "not edited" (changes.ts), so they may only be
      // brought together when that was already true.
      ...(ledger && revision && !isEdited(record, ledger) ? { updatedAt: now } : {}),
    })
    .where(eq(bankTransactions.id, record.id));
}

async function applyRemovals(tx: Transaction, rows: Known[], now: Date) {
  const ledgerIds: string[] = [];
  const recordIds: string[] = [];
  for (const { record, ledger } of rows) {
    const action = onRemoved(record, ledger);
    if (action === "review") {
      await tx
        .update(bankTransactions)
        .set({ state: "review", updatedAt: now })
        .where(eq(bankTransactions.id, record.id));
      continue;
    }
    if (action === "delete" && ledger) ledgerIds.push(ledger.id);
    recordIds.push(record.id);
  }
  for (const ids of batches(ledgerIds))
    await tx.delete(transactions).where(inArray(transactions.id, ids));
  for (const ids of batches(recordIds))
    await tx.delete(bankTransactions).where(inArray(bankTransactions.id, ids));
}

async function insertAdded(
  tx: Transaction,
  userId: string,
  added: (BankEntry & { accountId: string })[],
  categoryByMerchant: ReadonlyMap<string, string>,
  now: Date,
) {
  // A category can be deleted while AI is thinking; locking the ones still there
  // keeps one missing category from failing the whole sync.
  const suggested = [...new Set(categoryByMerchant.values())];
  const usable = new Set(
    suggested.length
      ? (
          await tx
            .select({ id: categories.id })
            .from(categories)
            .where(and(eq(categories.userId, userId), inArray(categories.id, suggested)))
            .for("key share")
        ).map((row) => row.id)
      : [],
  );
  for (const batch of batches(added)) {
    const rows = batch.map((entry) => ({ entry, id: randomUUID() }));
    await tx.insert(transactions).values(
      rows.map(({ entry, id }) => {
        const categoryId = needsCategory(entry)
          ? categoryByMerchant.get(merchantKey(entry.merchant))
          : undefined;
        return {
          id,
          userId,
          accountId: entry.accountId,
          categoryId: categoryId && usable.has(categoryId) ? categoryId : null,
          merchant: entry.merchant,
          amountCents: entry.amountCents,
          kind: entry.kind,
          excludeFromBudget: entry.excludeFromBudget,
          source: "bank",
          externalId: `plaid:${entry.plaidTransactionId}`,
          occurredAt: ledgerDay(entry.occurredOn),
          createdAt: now,
          updatedAt: now,
        };
      }),
    );
    await tx.insert(bankTransactions).values(
      rows.map(({ entry, id }) => ({
        userId,
        accountId: entry.accountId,
        plaidTransactionId: entry.plaidTransactionId,
        merchant: entry.merchant,
        amountCents: entry.amountCents,
        occurredOn: entry.occurredOn,
        transactionId: id,
        createdLedgerRow: true,
        state: "linked",
        createdAt: now,
        updatedAt: now,
      })),
    );
  }
}

/** Income is filed by source and internal moves stay out of the budget. */
export function needsCategory(entry: BankEntry): boolean {
  return !entry.excludeFromBudget && entry.kind !== "income";
}

function batches<T>(items: T[]): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += BATCH) result.push(items.slice(i, i + BATCH));
  return result;
}
