import { localCalendarDate } from "./calendar";
import { monthTotals } from "./trends";
import type { BudgetSummary, Transaction } from "./types";

/** The API summary remains authoritative for the current month. Another month reuses the
 * ledger's own totals with that month's budget, matching Budget's month-aware view. */
export function personalOverviewSummary(
  current: BudgetSummary,
  transactions: Transaction[],
  month: string,
  budgetCents: number,
  now = new Date(),
): BudgetSummary {
  if (month === localCalendarDate(now).slice(0, 7)) return current;
  const { spentCents, incomeCents } = monthTotals(transactions, month);
  return {
    ...current,
    budgetCents,
    spentCents,
    incomeCents,
    savedCents: incomeCents - spentCents,
    safeToSpendCents: Math.max(0, budgetCents - spentCents),
    daysLeft: 0,
    monthLabel: month,
  };
}
