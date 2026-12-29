import { merchantGroupKey } from "@/lib/import/normalize";
import { localCalendarDate, shiftCalendarDate } from "./calendar";
import { expenseContributionCents, isReimbursement } from "./transactions/reimbursement";
import type { Transaction } from "./types";

/** Frequent spots and the "Places" list in Trends. Both ledgers use this, so a
 * place is one place however its name was typed. Pure; cents throughout. */

/** A place is never frequent before its third visit. */
export const MIN_VISITS = 3;
const RECENT_DAYS = 30;

export interface FrequentSpot<T extends Transaction = Transaction> {
  key: string;
  /** The latest spelling. */
  name: string;
  emoji: string;
  cents: number;
  /** Days with a purchase: two receipts from one trip are one visit. */
  visits: number;
  /** Average spent per visit, from past amounts only. */
  perVisitCents: number;
  /** YYYY-MM-DD */
  lastDate: string;
  /** The records behind the figures, newest first, so a drill-down adds up. */
  rows: T[];
}

export function placeKey(row: Pick<Transaction, "merchant" | "categoryName">): string {
  return merchantGroupKey(row.merchant.trim() || row.categoryName);
}

/** Display name of each place: the spelling on its latest record. On one day the
 * first listed wins, as it does in frequentSpots, so both show the same name. */
export function placeNames(rows: Transaction[]): Map<string, string> {
  const latest = new Map<string, Transaction>();
  for (const row of rows) {
    const key = placeKey(row);
    const seen = latest.get(key);
    if (!seen || row.occurredAt > seen.occurredAt) latest.set(key, row);
  }
  return new Map(
    [...latest].map(([key, row]) => [key, row.merchant.trim() || row.categoryName] as const),
  );
}

/** Home's Frequent spots window: the month being viewed, up to today, so records dated
 * ahead never count as visits. */
export function monthWindow(month: string, today = localCalendarDate()) {
  const end = `${month}-31`;
  return { from: `${month}-01`, to: end < today ? end : today };
}

/** The daily note's window: today and the preceding 29 ledger dates. Ledger dates rather
 * than elapsed hours, so DST and date-only Group entries agree with Personal. */
export function recentWindow(now = new Date()): { from: string; to: string } {
  const to = localCalendarDate(now);
  return { from: shiftCalendarDate(to, -(RECENT_DAYS - 1)), to };
}

/** Three visits in a month are a habit; three in a year are not. Longer periods ask
 * for about one visit every two months. */
export function minVisitsFor(months: number): number {
  return Math.max(MIN_VISITS, Math.ceil(months / 2));
}

/** Places with at least `minVisits` visits in the window, most visits first. Leaves out
 * income, refunds, internal moves and payments linked to a recurring bill: a
 * weekly bill is not somewhere you go. `to` keeps future-dated records out. */
export function frequentSpots<T extends Transaction>(
  rows: T[],
  {
    from = "",
    to,
    limit,
    minVisits = MIN_VISITS,
  }: { from?: string; to: string; limit: number; minVisits?: number },
): FrequentSpot<T>[] {
  const byPlace = new Map<string, T[]>();
  for (const row of rows) {
    const date = row.occurredAt.slice(0, 10);
    if (row.excludeFromBudget || row.isIncome || isReimbursement(row) || row.recurringItemId)
      continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < from || date > to) continue;
    const key = placeKey(row);
    byPlace.set(key, [...(byPlace.get(key) ?? []), row]);
  }
  return [...byPlace]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      const cents = sorted.reduce((total, row) => total + expenseContributionCents(row), 0);
      const visits = new Set(sorted.map((row) => row.occurredAt.slice(0, 10))).size;
      return {
        key,
        name: sorted[0].merchant.trim() || sorted[0].categoryName,
        emoji: sorted[0].emoji,
        cents,
        visits,
        perVisitCents: Math.round(cents / visits),
        lastDate: sorted[0].occurredAt.slice(0, 10),
        rows: sorted,
      };
    })
    .filter((spot) => spot.visits >= minVisits)
    .sort((a, b) => b.visits - a.visits || b.cents - a.cents)
    .slice(0, limit);
}

/** "About $21": whole dollars from $10 up, exact cents below, where rounding
 * would misstate a small habit such as coffee. */
export function aboutCents(cents: number): number {
  return Math.abs(cents) >= 1000 ? Math.round(cents / 100) * 100 : cents;
}
