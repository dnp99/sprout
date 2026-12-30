import { averageMonthCents } from "./spending-bars";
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
  return {
    months,
    averageCents: averageMonthCents(
      months,
      transactions,
      current.comparison.cutoffDay === null ? null : month,
    ),
    /** The month on screen on its own; its comparison is the change to report. */
    current,
    /** One month with money in it has no history to show yet. */
    worthShowing: months.filter((point) => point.cents !== 0).length > 1,
  };
}
