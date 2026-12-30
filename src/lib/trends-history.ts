import type { SpendingRecord } from "./overview-insights";
import {
  buildTrendsPage,
  trendsRowHas,
  type TrendsGroupingContext,
  type TrendsPageInput,
} from "./trends-page";

/**
 * One category's six months up to the month on screen, whatever period the page
 * shows. Built from the page's own model, so the last bar is the amount its row
 * shows for that month, with the same filters and refund rules.
 */
export function categoryHistory(
  { transactions, month, side, filters, now }: Omit<TrendsPageInput, "period">,
  key: string,
  context: TrendsGroupingContext,
) {
  const scoped = {
    transactions: transactions.filter((row) => trendsRowHas(row, key, "category", context)),
    categories: context.categories,
    month,
    side,
    filters,
    now,
  };
  const current = buildTrendsPage({ ...scoped, period: "month" });
  const months = (buildTrendsPage({ ...scoped, period: "6m" }).months ?? []).map((point) =>
    // Honours "Count up to", which only the single month understands.
    point.key === month ? { ...point, cents: current.totalCents } : point,
  );
  // An unfinished month would drag the average down, and so would months from
  // before the person kept records at all.
  const first = firstMonth(transactions);
  const averaged = months.filter(
    ({ key: monthKey }) =>
      monthKey >= first && (monthKey !== month || current.comparison.cutoffDay === null),
  );
  return {
    months,
    averageCents: averaged.length
      ? Math.round(averaged.reduce((total, point) => total + point.cents, 0) / averaged.length)
      : null,
    /** The month on screen on its own; its comparison is the change to report. */
    current,
    /** One month with money in it has no history to show yet. */
    worthShowing: months.filter((point) => point.cents !== 0).length > 1,
  };
}

function firstMonth(transactions: SpendingRecord[]): string {
  return transactions
    .reduce((first, row) => (row.occurredAt < first ? row.occurredAt : first), "9999")
    .slice(0, 7);
}
