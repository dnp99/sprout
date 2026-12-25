import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { bankTransactions, categories, transactions } from "@/db/schema";
import { ledgerDay } from "@/lib/calendar";
import { merchantKey } from "@/lib/import/normalize";
import type { BankEntry } from "./convert";
import type { Transaction } from "./revocations";

/** Turning bank transactions into rows in Personal. */

/** Rows per statement, well under PostgreSQL's parameter limit. */
const BATCH = 500;
export function batches<T>(items: T[]): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += BATCH) result.push(items.slice(i, i + BATCH));
  return result;
}

/** Income is filed by source and internal moves stay out of the budget. */
export function needsCategory(entry: Pick<BankEntry, "kind" | "excludeFromBudget">): boolean {
  return !entry.excludeFromBudget && entry.kind !== "income";
}

/** Insert ledger rows and return their ids, in order. The caller must give each
 *  one's bank record the same `now` as `updatedAt` (see changes.ts). */
export async function insertLedgerRows(
  tx: Transaction,
  userId: string,
  added: (BankEntry & { accountId: string })[],
  categoryByMerchant: ReadonlyMap<string, string>,
  now: Date,
): Promise<string[]> {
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
  const rows = added.map((entry) => {
    const categoryId = needsCategory(entry)
      ? categoryByMerchant.get(merchantKey(entry.merchant))
      : undefined;
    return {
      id: randomUUID(),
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
  });
  for (const batch of batches(rows)) await tx.insert(transactions).values(batch);
  return rows.map((row) => row.id);
}

export interface NewRecord {
  entry: BankEntry & { accountId: string };
  transactionId: string | null;
  createdLedgerRow: boolean;
  state: "linked" | "review";
}

export async function insertRecords(
  tx: Transaction,
  userId: string,
  records: NewRecord[],
  now: Date,
) {
  for (const batch of batches(records))
    await tx.insert(bankTransactions).values(
      batch.map(({ entry, ...record }) => ({
        ...record,
        userId,
        accountId: entry.accountId,
        plaidTransactionId: entry.plaidTransactionId,
        merchant: entry.merchant,
        amountCents: entry.amountCents,
        occurredOn: entry.occurredOn,
        createdAt: now,
        updatedAt: now,
      })),
    );
}
