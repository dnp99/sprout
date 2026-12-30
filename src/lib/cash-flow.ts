import type { Transaction } from "./types";
import { monthKeyLabel } from "./trends";
import { monthlySpendForKeys } from "./reports";

/**
 * Cash-flow view-model (plan 012) — income vs. expenses vs. net over time plus a
 * savings rate, all derived from transactions. Composes the existing spend/income
 * bucketing (which already drops `excludeFromBudget` rows — transfers, card/loan
 * payments), so cash flow ties out to the budget. Pure + unit-tested.
 */

export interface CashFlowMonth {
  /** "2026-06" — stable key. */
  key: string;
  /** "Jun" — short month label. */
  label: string;
  incomeCents: number;
  expenseCents: number;
  /** income − expense; negative when you dipped into savings. */
  netCents: number;
}

/** Income, expense and net per month for an explicit set of month keys (oldest
 *  first). Drives the cash-flow chart. */
export function monthlyCashFlow(transactions: Transaction[], keys: string[]): CashFlowMonth[] {
  return monthlySpendForKeys(transactions, keys).map((m) => ({
    key: m.key,
    label: m.label,
    incomeCents: m.incomeCents,
    expenseCents: m.spentCents,
    netCents: m.incomeCents - m.spentCents,
  }));
}

/** The cash-flow table as CSV text (Month, Income, Expenses, Net) for the export
 *  button. Amounts are plain signed decimals — no currency symbol or thousands
 *  separators — so they drop straight into a spreadsheet. Month labels ("July
 *  2026") contain no commas, so no quoting is needed. Oldest month first.
 *  `spendingOnly` leaves out income and net, for a report that has neither. */
export function cashFlowCsv(series: CashFlowMonth[], spendingOnly = false): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  const rows = [
    spendingOnly ? ["Month", "Expenses"] : ["Month", "Income", "Expenses", "Net"],
    ...series.map((m) =>
      spendingOnly
        ? [monthKeyLabel(m.key), money(m.expenseCents)]
        : [monthKeyLabel(m.key), money(m.incomeCents), money(m.expenseCents), money(m.netCents)],
    ),
  ];
  return rows.map((cols) => cols.join(",")).join("\n");
}

/** Download filename for the cash-flow CSV, stamped with the window it covers. */
export function cashFlowCsvFilename(series: CashFlowMonth[], spendingOnly = false): string {
  const name = spendingOnly ? "sprout-spending" : "sprout-cash-flow";
  const first = series[0]?.key;
  const last = series[series.length - 1]?.key;
  return first && last ? `${name}-${first}-to-${last}.csv` : `${name}.csv`;
}

export interface CashFlowSummary {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
  /** net ÷ income as a whole-number %, or null when there's no income to divide
   *  by (shown as "—"). Goal contributions don't count as saved — see plan 012. */
  savingsRatePct: number | null;
}

/** Totals + savings rate for a single month's income/expense figures. */
export function cashFlowSummary(month: {
  incomeCents: number;
  expenseCents: number;
}): CashFlowSummary {
  const netCents = month.incomeCents - month.expenseCents;
  const savingsRatePct =
    month.incomeCents > 0 ? Math.round((netCents / month.incomeCents) * 100) : null;
  return {
    incomeCents: month.incomeCents,
    expenseCents: month.expenseCents,
    netCents,
    savingsRatePct,
  };
}
