import { and, eq, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { bankConnections, bankTransactions, transactions, users } from "@/db/schema";
import { saveBalances, type Balances } from "./balances";
import { loadCandidates } from "./candidates";
import { isEdited, onRemoved, reviseLedger } from "./changes";
import type { BankEntry } from "./convert";
import { batches, insertLedgerRows, insertRecords, type NewRecord } from "./ledger-rows";
import { decideNew, pairWithEarlier, WINDOW_DAYS } from "./match";
import { queueBankActivity } from "@/lib/notifications/outbox";
import { savePending } from "./pending";
import type { Transaction } from "./revocations";

export interface SyncResult {
  /** Keyed by Plaid id, with the Sprout account each belongs to. */
  entries: Map<string, BankEntry & { accountId: string }>;
  /** Reported as not posted yet. */
  pending: (BankEntry & { accountId: string })[];
  removed: Set<string>;
  /** Null when the person has not agreed to them. */
  balances: Balances | null;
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
  connection: { id: string; userId: string; startDate: string; createdAt: Date },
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
        // It works again. A bank about to end access works too, but stays marked.
        status: sql`case when ${bankConnections.status} = 'needs_reconnect' then 'active' else ${bankConnections.status} end`,
        lastSyncedAt: now,
        lastErrorCode: null,
        syncLockedUntil: null,
        updatedAt: now,
      })
      .where(and(eq(bankConnections.id, connection.id), eq(bankConnections.syncLockedUntil, lock)))
      .returning({ id: bankConnections.id });
    if (!held) return false;
    if (result.balances) await saveBalances(tx, connection.id, result.balances);
    await savePending(tx, connection, result.pending, [
      ...result.entries.keys(),
      ...result.removed,
    ]);

    const known = await loadKnown(
      tx,
      and(
        eq(bankTransactions.userId, userId),
        inArray(bankTransactions.plaidTransactionId, [...result.entries.keys(), ...result.removed]),
      ),
    );
    const fresh: Fresh[] = [];
    for (const [id, entry] of result.entries) {
      const row = known.get(id);
      if (row) await applyChange(tx, row, entry, now);
      // The person starts on a chosen day and has recorded what came before it.
      else if (entry.occurredOn >= connection.startDate) fresh.push(entry);
    }

    const removed = [...result.removed].flatMap((id) => known.get(id) ?? []);
    const earlier = await loadEarlier(tx, connection, fresh, removed);
    const knownByRecord = new Map(earlier.map(({ known }) => [known.record, known]));
    const continued = pairWithEarlier(
      fresh,
      earlier.map(({ known, maxDays }) => ({ record: known.record, maxDays })),
    );
    for (const [entry, record] of continued)
      await continueRecord(tx, knownByRecord.get(record)!, entry, now);

    const taken = new Set(continued.values());
    await applyRemovals(
      tx,
      removed.filter(({ record }) => !taken.has(record)),
      now,
    );
    await saveNew(
      tx,
      userId,
      fresh.filter((entry) => !continued.has(entry)),
      result.categoryByMerchant,
      now,
    );
    await queueBankActivity(tx, userId, connection.createdAt, now);
    return true;
  });
}

type Fresh = BankEntry & { accountId: string };
type Known = Awaited<ReturnType<typeof loadKnown>> extends Map<string, infer Row> ? Row : never;

/** Bank records we already hold, with their ledger rows locked against edits. */
async function loadKnown(tx: Transaction, where: SQL | undefined) {
  const records = await tx.select().from(bankTransactions).where(where);
  const ledger = new Map<string, typeof transactions.$inferSelect>();
  for (const ids of batches(records.flatMap((record) => record.transactionId ?? []))) {
    const rows = await tx
      .select()
      .from(transactions)
      .where(inArray(transactions.id, ids))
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

/** Carry on an earlier record under the id Plaid now uses. */
async function continueRecord(tx: Transaction, known: Known, next: Fresh, now: Date) {
  const { record } = known;
  await tx
    .update(bankTransactions)
    .set({
      plaidTransactionId: next.plaidTransactionId,
      // It was waiting because the bank had removed it, and now it is back.
      ...(record.state === "review" && record.createdLedgerRow ? { state: "linked" } : {}),
    })
    .where(eq(bankTransactions.id, record.id));
  await applyChange(tx, known, next, now);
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

/** Records for the same purchases under other ids: those the bank is removing now,
 *  and those left by an earlier connection of the same account. */
async function loadEarlier(
  tx: Transaction,
  connection: { userId: string; createdAt: Date },
  fresh: Fresh[],
  removed: Known[],
) {
  if (fresh.length === 0) return [];
  const days = fresh.map((entry) => entry.occurredOn).sort();
  const previous = await loadKnown(
    tx,
    and(
      eq(bankTransactions.userId, connection.userId),
      inArray(bankTransactions.accountId, [...new Set(fresh.map((entry) => entry.accountId))]),
      lt(bankTransactions.createdAt, connection.createdAt),
      gte(bankTransactions.occurredOn, days[0]),
      lte(bankTransactions.occurredOn, days.at(-1)!),
    ),
  );
  return [
    ...removed.map((known) => ({ known, maxDays: WINDOW_DAYS })),
    ...[...previous.values()].map((known) => ({ known, maxDays: 0 })),
  ];
}

/** Link, ask about or add what is new to Sprout. */
async function saveNew(
  tx: Transaction,
  userId: string,
  entries: Fresh[],
  categoryByMerchant: ReadonlyMap<string, string>,
  now: Date,
) {
  const candidates = await loadCandidates(
    tx,
    userId,
    entries.map((entry) => entry.occurredOn),
  );
  const decisions = decideNew(entries, candidates);
  const records: NewRecord[] = [];
  const added: Fresh[] = [];
  for (const entry of entries) {
    const decision = decisions.get(entry.plaidTransactionId)!;
    if (decision.type === "add") added.push(entry);
    else
      records.push({
        entry,
        transactionId: decision.type === "link" ? decision.transactionId : null,
        createdLedgerRow: false,
        state: decision.type === "link" ? "linked" : "review",
      });
  }
  const ids = await insertLedgerRows(tx, userId, added, categoryByMerchant, now);
  added.forEach((entry, index) =>
    records.push({ entry, transactionId: ids[index], createdLedgerRow: true, state: "linked" }),
  );
  await insertRecords(tx, userId, records, now);
}
