import { and, desc, eq, gte, isNotNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, bankTransactions, transactions, users } from "@/db/schema";
import { shiftCalendarDate } from "@/lib/calendar";
import { resolveMerchantCategories } from "@/lib/ingest/resolve";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import { loadBankRecords, loadCandidates, loadGroupCandidates } from "./candidates";
import { BankSyncError } from "./connections";
import { everydayType } from "./convert";
import {
  MAX_COVERED,
  type BankReviewAnswer,
  type BankReviewCovered,
  type BankReviewItem,
} from "./dto";
import { insertLedgerRows, needsCategory } from "./ledger-rows";
import { clearlyGroupExpense, possibleMatches } from "./match";
import type { Transaction } from "./revocations";
import { isUuid } from "./route";

/**
 * "Check these": bank transactions only the person can place. What each might match
 * is worked out when the list is read, never stored, so it reflects entries added,
 * edited or matched since.
 */

/** How long after a purchase a group expense for it is still looked for. */
const GROUP_LOOKBACK_DAYS = 60;
const AI_TIMEOUT_MS = 10_000;

export async function listReview(userId: string): Promise<BankReviewItem[]> {
  return getDb().transaction((tx) => loadItems(tx, userId));
}

async function loadItems(
  tx: Transaction,
  userId: string,
  recordId?: string,
): Promise<BankReviewItem[]> {
  const recent = shiftCalendarDate(new Date().toISOString().slice(0, 10), -GROUP_LOOKBACK_DAYS);
  const rows = await tx
    .select({ record: bankTransactions, ledger: transactions, accountName: accounts.name })
    .from(bankTransactions)
    .innerJoin(accounts, eq(accounts.id, bankTransactions.accountId))
    .leftJoin(transactions, eq(transactions.id, bankTransactions.transactionId))
    .where(
      and(
        eq(bankTransactions.userId, userId),
        recordId ? eq(bankTransactions.id, recordId) : undefined,
        or(
          eq(bankTransactions.state, "review"),
          and(
            eq(bankTransactions.state, "linked"),
            eq(bankTransactions.createdLedgerRow, true),
            isNotNull(bankTransactions.transactionId),
            gte(bankTransactions.occurredOn, recent),
          ),
        ),
      ),
    )
    .orderBy(desc(bankTransactions.occurredOn), bankTransactions.id);

  const waiting = rows.filter((row) => row.record.state === "review");
  const asNew = waiting.filter((row) => !row.record.createdLedgerRow);
  // An amount they changed, or a row they excluded, is already dealt with.
  const inPersonal = rows.filter(
    ({ record, ledger }) =>
      record.state === "linked" &&
      ledger &&
      !ledger.excludeFromBudget &&
      ledger.amountCents === record.amountCents,
  );
  const candidates = await loadCandidates(
    tx,
    userId,
    asNew.map((row) => row.record.occurredOn),
  );
  const groupCandidates = await loadGroupCandidates(
    tx,
    userId,
    inPersonal.map((row) => row.record.occurredOn),
  );
  // Only the whole list offers answering together.
  const records = recordId
    ? []
    : await loadBankRecords(
        tx,
        userId,
        [...asNew, ...inPersonal].map((row) => row.record.occurredOn),
      );

  const item = (
    { record, accountName }: (typeof rows)[number],
    question: BankReviewItem["question"],
    rest: Partial<BankReviewItem> = {},
  ): BankReviewItem => ({
    id: record.id,
    question,
    accountName,
    merchant: record.merchant,
    amountCents: record.amountCents,
    occurredOn: record.occurredOn,
    matches: [],
    clear: clearlyGroupExpense(record, rest.matches ?? [], records),
    ...rest,
  });
  return [
    ...asNew.map((row) => item(row, "new", { matches: possibleMatches(row.record, candidates) })),
    ...inPersonal.flatMap((row) => {
      const matches = possibleMatches(row.record, groupCandidates);
      return matches.length ? [item(row, "group", { matches })] : [];
    }),
    ...waiting.flatMap((row) => {
      // Without a ledger row they have deleted it themselves: nothing left to ask.
      if (!row.record.createdLedgerRow || !row.ledger) return [];
      const { merchant, amountCents, occurredAt } = row.ledger;
      return [
        item(row, "removed", {
          merchant,
          amountCents,
          occurredOn: occurredAtInputValue(occurredAt),
        }),
      ];
    }),
  ];
}

export function parseAnswer(body: unknown): BankReviewAnswer | null {
  const { action, transactionId } = (body ?? {}) as Record<string, unknown>;
  if (action === "keep" || action === "leaveOut") return { action };
  if (action === "same" && typeof transactionId === "string") return { action, transactionId };
  return null;
}

/** Act on one answer. The question is worked out again first, so an answer to a list
 *  that has gone stale is refused (409) rather than applied to something else. */
export async function answerReview(
  userId: string,
  recordId: string,
  answer: BankReviewAnswer,
): Promise<void> {
  const category = answer.action === "keep" ? await suggestCategory(userId, recordId) : new Map();
  await getDb().transaction(async (tx) => {
    // Waits for a sync that is saving, and keeps one from starting: both take locks
    // on the same rows, in a different order.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const [item] = await loadItems(tx, userId, recordId);
    if (!item) throw stale();
    const { record, ledger, accountType } = await loadRecord(tx, userId, recordId);
    if (
      answer.action === "leaveOut" &&
      answer.matchId &&
      !item.matches.some(({ id }) => id === answer.matchId)
    )
      throw stale();
    const now = new Date();
    const update = (set: Partial<typeof bankTransactions.$inferInsert>) =>
      tx
        .update(bankTransactions)
        .set({ ...set, updatedAt: now })
        .where(eq(bankTransactions.id, recordId));

    if (item.question === "new") {
      if (answer.action === "leaveOut") return void (await update({ state: "dismissed" }));
      if (answer.action === "keep") {
        const entry = { ...record, ...everydayType(record.amountCents, accountType === "credit") };
        const [transactionId] = await insertLedgerRows(tx, userId, [entry], category, now);
        return void (await update({ state: "linked", createdLedgerRow: true, transactionId }));
      }
      const match = item.matches.find(
        ({ type, id }) => type === "entry" && id === answer.transactionId,
      );
      if (!match) throw stale();
      // Only a tip gets here with another amount, and the bank knows what was paid.
      if (match.amountCents !== record.amountCents)
        await tx
          .update(transactions)
          .set({ amountCents: record.amountCents, updatedAt: now })
          .where(eq(transactions.id, match.id));
      return void (await update({ state: "linked", transactionId: match.id }));
    }

    if (answer.action === "same" || !ledger) throw stale();
    if (answer.action === "leaveOut") {
      await tx.delete(transactions).where(eq(transactions.id, ledger.id));
      if (item.question === "group") return void (await update({ state: "dismissed" }));
    } else if (item.question === "group")
      return void (await tx
        .update(bankTransactions)
        // Not a sync write, so the timestamp that tells edits apart stays as it is.
        .set({ state: "kept" })
        .where(eq(bankTransactions.id, recordId)));
    // The bank no longer has it. Whatever stays is the person's own entry now, and
    // may be matched again if the bank reports the purchase anew.
    await tx.delete(bankTransactions).where(eq(bankTransactions.id, recordId));
  });
}

export function parseCovered(body: unknown): BankReviewCovered[] | null {
  const { covered } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(covered) || !covered.length || covered.length > MAX_COVERED) return null;
  const valid = covered.every((one) => isUuid(one?.id) && isUuid(one?.matchId));
  return valid ? covered.map(({ id, matchId }) => ({ id, matchId })) : null;
}

/** Leave out several purchases a group covers. Each stands alone, so one that has
 *  changed since it was shown does not hold back the rest. */
export async function answerCovered(
  userId: string,
  covered: readonly BankReviewCovered[],
): Promise<{ failed: number }> {
  let failed = 0;
  for (const { id, matchId } of covered) {
    try {
      await answerReview(userId, id, { action: "leaveOut", matchId });
    } catch (error) {
      failed++;
      // By name only: a database error quotes the values of its query.
      if (!(error instanceof BankSyncError))
        console.error("Bank review answer:", error instanceof Error ? error.name : "unknown error");
    }
  }
  return { failed };
}

async function loadRecord(tx: Transaction, userId: string, recordId: string) {
  const [row] = await tx
    .select({ record: bankTransactions, ledger: transactions, accountType: accounts.type })
    .from(bankTransactions)
    .innerJoin(accounts, eq(accounts.id, bankTransactions.accountId))
    .leftJoin(transactions, eq(transactions.id, bankTransactions.transactionId))
    .where(and(eq(bankTransactions.id, recordId), eq(bankTransactions.userId, userId)));
  return row;
}

/** Before the transaction opens, because AI can take seconds. */
async function suggestCategory(userId: string, recordId: string): Promise<Map<string, string>> {
  const row = await getDb().transaction((tx) => loadRecord(tx, userId, recordId));
  if (!row || row.record.state !== "review" || row.record.createdLedgerRow) return new Map();
  const type = everydayType(row.record.amountCents, row.accountType === "credit");
  if (!needsCategory(type)) return new Map();
  return resolveMerchantCategories(userId, [row.record.merchant], { aiTimeoutMs: AI_TIMEOUT_MS });
}

function stale() {
  return new BankSyncError("This has already been answered or has changed.", 409);
}
