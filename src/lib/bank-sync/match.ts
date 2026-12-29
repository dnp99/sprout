import { merchantKey } from "@/lib/import/normalize";

/**
 * Is this bank transaction already in Sprout? Pure rules; candidates.ts finds what
 * to compare with, save.ts and review.ts act on the answer.
 *
 * A wrong automatic match hides real spending, and a missed one counts it twice, so
 * only a match nobody would argue with is made without asking.
 */

/** How long a purchase may take from being typed to being posted, or the reverse. */
export const WINDOW_DAYS = 4;

export interface Subject {
  merchant: string;
  /** Signed cents. */
  amountCents: number;
  /** YYYY-MM-DD */
  occurredOn: string;
}

export interface Candidate extends Subject {
  id: string;
  /** Something in Personal, a group expense this person paid, or money sent
   *  between members of a group. */
  type: "entry" | "expense" | "repayment";
  groupName: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export function daysApart(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / DAY_MS;
}

/** People type "Costco" where the bank says "Costco Wholesale". */
export function sameMerchant(a: string, b: string): boolean {
  const [short, long] = [merchantKey(a), merchantKey(b)].sort((x, y) => x.length - y.length);
  return short !== "" && (short === long || (short.length >= 3 && long.includes(short)));
}

/** Typed before the tip: same place, up to 30% more on the bank's side. */
function couldBeTip(bank: Subject, entry: Subject): boolean {
  const paid = -bank.amountCents;
  const typed = -entry.amountCents;
  return typed > 0 && paid > typed && paid * 10 <= typed * 13;
}

/** Everything this could be, likeliest first. */
export function possibleMatches(bank: Subject, candidates: readonly Candidate[]): Candidate[] {
  return candidates
    .filter((candidate) => {
      if (daysApart(bank.occurredOn, candidate.occurredOn) > WINDOW_DAYS) return false;
      if (candidate.amountCents === bank.amountCents) return true;
      return (
        candidate.type === "entry" &&
        couldBeTip(bank, candidate) &&
        sameMerchant(bank.merchant, candidate.merchant)
      );
    })
    .map((candidate) => ({
      candidate,
      rank:
        (candidate.amountCents === bank.amountCents ? 0 : 100) +
        (sameMerchant(bank.merchant, candidate.merchant) ? 0 : 10) +
        daysApart(bank.occurredOn, candidate.occurredOn),
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ candidate }) => candidate);
}

/** The group record an already answered bank transaction went to. The amount may have been
 *  changed in the group since, so the same merchant close by will do as well. */
export function groupRecordFor(
  bank: Subject,
  candidates: readonly Candidate[],
): Candidate | undefined {
  return (
    possibleMatches(bank, candidates)[0] ??
    candidates.find(
      (candidate) =>
        candidate.type === "expense" &&
        daysApart(bank.occurredOn, candidate.occurredOn) <= WINDOW_DAYS &&
        sameMerchant(bank.merchant, candidate.merchant),
    )
  );
}

/** Whether these matches leave no real doubt that a group expense covers this purchase,
 *  so it may be answered together with others. `records` is every bank transaction that
 *  could use up that expense, this one included: two coffees and one group expense for
 *  a coffee must not both be left out. */
export function clearlyGroupExpense(
  bank: Subject,
  matches: readonly Candidate[],
  records: readonly Subject[],
): boolean {
  const [expense] = matches;
  if (matches.length !== 1 || expense.type !== "expense" || bank.amountCents >= 0) return false;
  const fits = (record: Subject) =>
    record.amountCents === expense.amountCents &&
    sameMerchant(record.merchant, expense.merchant) &&
    daysApart(record.occurredOn, expense.occurredOn) <= WINDOW_DAYS;
  return fits(bank) && records.filter(fits).length === 1;
}

export type Decision = { type: "link"; transactionId: string } | { type: "ask" } | { type: "add" };

/** Decide for every new bank transaction together, because one existing entry can
 *  stand for only one of them. */
export function decideNew(
  entries: readonly (Subject & { plaidTransactionId: string; excludeFromBudget: boolean })[],
  candidates: readonly Candidate[],
): Map<string, Decision> {
  const decisions = new Map<string, Decision>();
  const free = new Set(candidates);
  const certain = (bank: Subject) =>
    [...free].filter(
      (c) =>
        c.type === "entry" &&
        c.amountCents === bank.amountCents &&
        daysApart(c.occurredOn, bank.occurredOn) <= WINDOW_DAYS &&
        sameMerchant(c.merchant, bank.merchant),
    );
  const link = (plaidId: string, candidate: Candidate) => {
    free.delete(candidate);
    decisions.set(plaidId, { type: "link", transactionId: candidate.id });
  };

  // Same day first, so a daily coffee pairs up with its own day. Two identical
  // entries on one day are interchangeable, so either will do.
  for (const bank of entries) {
    const today = certain(bank).find((c) => c.occurredOn === bank.occurredOn);
    if (today) link(bank.plaidTransactionId, today);
  }
  for (const bank of entries) {
    if (decisions.has(bank.plaidTransactionId)) continue;
    const matches = certain(bank);
    if (matches.length === 1) link(bank.plaidTransactionId, matches[0]);
    // Transfers and card payments count toward nothing, so a second copy does no
    // harm and is not worth a question.
    else if (!bank.excludeFromBudget && possibleMatches(bank, [...free]).length)
      decisions.set(bank.plaidTransactionId, { type: "ask" });
    else decisions.set(bank.plaidTransactionId, { type: "add" });
  }
  return decisions;
}

type Placed = Pick<Subject, "amountCents" | "occurredOn"> & { accountId: string };

/**
 * Pair new transactions with earlier bank records of the same purchase, which Plaid
 * reports under a new id when a bank is connected again (`maxDays` 0: the same data
 * a second time) or when it replaces a transaction it removes. Continuing the record
 * keeps the person's edits, answers and deletions.
 */
export function pairWithEarlier<New extends Placed, Old extends Placed>(
  entries: readonly New[],
  earlier: readonly { record: Old; maxDays: number }[],
): Map<New, Old> {
  const free = new Set(earlier);
  const pairs = new Map<New, Old>();
  for (const entry of entries) {
    let best: { option: (typeof earlier)[number]; days: number } | null = null;
    for (const option of free) {
      const { record, maxDays } = option;
      if (record.accountId !== entry.accountId || record.amountCents !== entry.amountCents)
        continue;
      const days = daysApart(record.occurredOn, entry.occurredOn);
      if (days <= maxDays && (!best || days < best.days)) best = { option, days };
    }
    if (!best) continue;
    free.delete(best.option);
    pairs.set(entry, best.option.record);
  }
  return pairs;
}
