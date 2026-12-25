import type { Transaction } from "@/lib/types";
import { expenseContributionCents } from "./reimbursement";

/** The little a day heading needs from a record in either ledger. */
export interface DayRow {
  id: string;
  /** Calendar day, `YYYY-MM-DD`. */
  date: string;
  /** What the record adds to spending; a refund is negative. */
  spentCents: number;
  incomeCents: number;
}

export interface DayHeading {
  /** The day, or `"upcoming"` for every day after today together. */
  day: string;
  /** Records under the heading, stated when they are collapsed. */
  count: number;
  /** Every record of the day in the full list, including other pages. */
  ids: string[];
  spentCents: number;
  incomeCents: number;
}

export const UPCOMING = "upcoming";

/** Excluded records stay listed but count toward nothing, as in `monthTotals`. */
export function personalDayRow(txn: Transaction): DayRow {
  const counts = !txn.excludeFromBudget;
  return {
    id: txn.id,
    date: txn.occurredAt.slice(0, 10),
    spentCents: counts ? expenseContributionCents(txn) : 0,
    incomeCents: counts && txn.isIncome ? txn.amountCents : 0,
  };
}

export function dayRowTotals(rows: DayRow[]) {
  const totals = { spentCents: 0, incomeCents: 0 };
  for (const row of rows) {
    totals.spentCents += row.spentCents;
    totals.incomeCents += row.incomeCents;
  }
  return totals;
}

const emptyHeading = (day: string): DayHeading => ({
  day,
  count: 0,
  ids: [],
  spentCents: 0,
  incomeCents: 0,
});

/** Count bank purchases still pending under Upcoming. They add to no amount. Returns a
 * heading of their own when no record is upcoming, for the list to place itself. */
export function countPending(headings: Map<string, DayHeading>, count: number): DayHeading | null {
  if (!count) return null;
  for (const heading of headings.values())
    if (heading.day === UPCOMING) {
      heading.count += count;
      return null;
    }
  return { ...emptyHeading(UPCOMING), count };
}

/** Headings keyed by the record they precede. `shown` must be in date order.
 * Totals come from `all`, so a day split across two pages states the same,
 * complete amount on both. */
export function dayHeadings(
  shown: DayRow[],
  all: DayRow[],
  today: string,
): Map<string, DayHeading> {
  const dayOf = (row: DayRow) => (row.date > today ? UPCOMING : row.date);
  const days = new Map<string, DayHeading>();
  for (const row of all) {
    const day = dayOf(row);
    const heading = days.get(day) ?? emptyHeading(day);
    heading.count += 1;
    heading.ids.push(row.id);
    heading.spentCents += row.spentCents;
    heading.incomeCents += row.incomeCents;
    days.set(day, heading);
  }
  const headings = new Map<string, DayHeading>();
  shown.forEach((row, index) => {
    const day = dayOf(row);
    if (index > 0 && dayOf(shown[index - 1]) === day) return;
    headings.set(row.id, days.get(day) ?? emptyHeading(day));
  });
  return headings;
}
