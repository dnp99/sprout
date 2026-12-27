import { and, eq, gte, isNull, lt, lte, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  bankTransactions,
  groupEntries,
  groupMembers,
  groupRepayments,
  groups,
  transactions,
} from "@/db/schema";
import { shiftCalendarDate } from "@/lib/calendar";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import { WINDOW_DAYS, type Candidate, type Subject } from "./match";
import type { Transaction } from "./revocations";

/** The days in which something matching any of these dates could lie. */
function searchRange(days: readonly string[]) {
  const sorted = [...days].sort();
  return {
    from: shiftCalendarDate(sorted[0], -WINDOW_DAYS),
    to: shiftCalendarDate(sorted.at(-1)!, WINDOW_DAYS),
  };
}

/** Bank transactions near these days that a group expense could stand for, answered or
 *  not. "kept" ones were said to be separate from the group's record. */
export async function loadBankRecords(
  tx: Transaction,
  userId: string,
  days: readonly string[],
): Promise<Subject[]> {
  if (days.length === 0) return [];
  const { from, to } = searchRange(days);
  return tx
    .select({
      merchant: bankTransactions.merchant,
      amountCents: bankTransactions.amountCents,
      occurredOn: bankTransactions.occurredOn,
    })
    .from(bankTransactions)
    .where(
      and(
        eq(bankTransactions.userId, userId),
        ne(bankTransactions.state, "kept"),
        gte(bankTransactions.occurredOn, from),
        lte(bankTransactions.occurredOn, to),
      ),
    );
}

/** Everything already in Sprout near these days. */
export async function loadCandidates(
  tx: Transaction,
  userId: string,
  days: readonly string[],
): Promise<Candidate[]> {
  if (days.length === 0) return [];
  return [
    ...(await loadEntryCandidates(tx, userId, days)),
    ...(await loadGroupCandidates(tx, userId, days)),
  ];
}

/** Personal entries that no bank transaction stands for yet. Shares copied from a
 *  group are left out: they are part of a purchase, never the whole of one. */
async function loadEntryCandidates(
  tx: Transaction,
  userId: string,
  days: readonly string[],
): Promise<Candidate[]> {
  const { from, to } = searchRange(days);
  const rows = await tx
    .select({
      id: transactions.id,
      merchant: transactions.merchant,
      amountCents: transactions.amountCents,
      occurredAt: transactions.occurredAt,
    })
    .from(transactions)
    .leftJoin(bankTransactions, eq(bankTransactions.transactionId, transactions.id))
    .where(
      and(
        eq(transactions.userId, userId),
        isNull(bankTransactions.id),
        // Typed entries have no source, and NULL <> 'group' is not true in SQL.
        or(isNull(transactions.source), ne(transactions.source, "group")),
        // Midnight to midnight: imports are not all stored at noon.
        gte(transactions.occurredAt, new Date(`${from}T00:00:00Z`)),
        lt(transactions.occurredAt, new Date(`${shiftCalendarDate(to, 1)}T00:00:00Z`)),
      ),
    )
    .orderBy(transactions.occurredAt, transactions.id)
    // A match must still exist when it is linked at the end of this transaction.
    .for("key share", { of: transactions });
  return rows.map(({ occurredAt, ...row }) => ({
    ...row,
    occurredOn: occurredAtInputValue(occurredAt),
    type: "entry",
    groupName: null,
  }));
}

/** Money this person moved for a group: expenses they paid (or refunds they got),
 *  and repayments they sent or received. Personal holds at most their share, so the
 *  bank's full amount beside it would count the purchase again. Reads only. */
export async function loadGroupCandidates(
  tx: Transaction,
  userId: string,
  days: readonly string[],
): Promise<Candidate[]> {
  if (days.length === 0) return [];
  const { from, to } = searchRange(days);
  const paid = await tx
    .select({
      id: groupEntries.id,
      merchant: groupEntries.merchant,
      amountCents: groupEntries.amountCents,
      occurredOn: groupEntries.occurredOn,
      groupName: groups.name,
    })
    .from(groupEntries)
    .innerJoin(groupMembers, eq(groupMembers.id, groupEntries.payerId))
    .innerJoin(groups, eq(groups.id, groupEntries.groupId))
    .where(
      and(
        eq(groupMembers.userId, userId),
        ne(groupEntries.kind, "income"),
        isNull(groupEntries.voidedAt),
        gte(groupEntries.occurredOn, from),
        lte(groupEntries.occurredOn, to),
      ),
    );
  const sender = alias(groupMembers, "sender");
  const recipient = alias(groupMembers, "recipient");
  const repaid = await tx
    .select({
      id: groupRepayments.id,
      amountCents: groupRepayments.amountCents,
      occurredOn: groupRepayments.occurredOn,
      groupName: groups.name,
      senderUserId: sender.userId,
      senderName: sender.name,
      recipientName: recipient.name,
    })
    .from(groupRepayments)
    .innerJoin(sender, eq(sender.id, groupRepayments.senderId))
    .innerJoin(recipient, eq(recipient.id, groupRepayments.recipientId))
    .innerJoin(groups, eq(groups.id, groupRepayments.groupId))
    .where(
      and(
        or(eq(sender.userId, userId), eq(recipient.userId, userId)),
        isNull(groupRepayments.reversedAt),
        gte(groupRepayments.occurredOn, from),
        lte(groupRepayments.occurredOn, to),
      ),
    );
  return [
    ...paid.map((row) => ({ ...row, type: "expense" as const })),
    ...repaid.map(({ senderUserId, senderName, recipientName, amountCents, ...row }) => {
      const sent = senderUserId === userId;
      return {
        ...row,
        type: "repayment" as const,
        merchant: sent ? recipientName : senderName,
        amountCents: sent ? -amountCents : amountCents,
      };
    }),
  ];
}
