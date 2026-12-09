import { monthTotals } from "./trends";
import type { Transaction } from "./types";

/** The two-card hero metrics shown at the top of the Personal Overview. Spending
 * and Income lead; net cash flow and savings rate ride as sublines, and each
 * headline carries a month-over-month delta. All values are signed integer
 * cents; percentages are display-ready numbers (never formatted here). */
export interface OverviewHeroMetrics {
  /** Positive magnitude of expenses for the month. */
  spendingCents: number;
  /** Positive magnitude of income for the month. */
  incomeCents: number;
  /** Net cash flow (income − spent); negative when overspending. */
  netCents: number;
  /** Rounded percent of income kept; null when there is no income to divide by. */
  savingsRatePct: number | null;
  /** Percent change vs the previous month; null when the prior month is a zero base. */
  spendingDeltaPct: number | null;
  incomeDeltaPct: number | null;
}

/** Previous calendar-month key ("YYYY-MM") for a given month key. */
export function previousMonthKey(month: string): string {
  const [year, m] = month.split("-").map(Number);
  // m is 1-based; Date month is 0-based, so (m - 2) lands on the prior month.
  const date = new Date(Date.UTC(year, m - 2, 1));
  return date.toISOString().slice(0, 7);
}

/** Percent change from previous to current. Null when the previous value is 0,
 * because a change from nothing has no meaningful percentage base. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

/** The already-authorized month totals each ledger supplies. Personal reads these
 * from its `BudgetSummary` (spent/income/saved); Group from its snapshot summary.
 * Positive magnitudes for spending/income; net is signed. */
export interface OverviewHeroTotals {
  spendingCents: number;
  incomeCents: number;
  netCents: number;
}

/** Derives the hero metrics from a ledger's authorized month totals plus its
 * transactions (used only to total the previous month for deltas). Shared by the
 * Personal and Group overviews so both present spending habits the same way. */
export function overviewHeroMetrics(
  totals: OverviewHeroTotals,
  transactions: Transaction[],
  month: string,
): OverviewHeroMetrics {
  const { spendingCents, incomeCents, netCents } = totals;
  const savingsRatePct = incomeCents > 0 ? Math.round((netCents / incomeCents) * 100) : null;
  const previous = monthTotals(transactions, previousMonthKey(month));
  return {
    spendingCents,
    incomeCents,
    netCents,
    savingsRatePct,
    spendingDeltaPct: pctChange(spendingCents, previous.spentCents),
    incomeDeltaPct: pctChange(incomeCents, previous.incomeCents),
  };
}
