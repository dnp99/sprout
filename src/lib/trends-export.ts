import { cashFlowCsv, cashFlowCsvFilename, monthlyCashFlow } from "./cash-flow";
import { ALL_CATEGORIES } from "./overview-insights";
import { periodMonthKeys } from "./reports";
import { matchesFilters, throughDateOf, type TrendsPageInput } from "./trends-page";

/**
 * The page's months as a file, holding only what its filters show. A single month
 * exports its six-month run-up; ranges export themselves.
 */
export function trendsCsv({
  transactions,
  filters,
  categories = [],
  period,
  month,
}: Required<Pick<TrendsPageInput, "transactions" | "filters" | "period" | "month">> &
  Pick<TrendsPageInput, "categories">) {
  const throughDate = throughDateOf(filters, period, month);
  const rows = transactions
    .filter(matchesFilters(filters, categories))
    .filter((row) => !throughDate || row.occurredAt.slice(0, 10) <= throughDate);
  const series = monthlyCashFlow(rows, periodMonthKeys(period === "month" ? "6m" : period, month));
  // Income has no spending category, so there is no net to give beside one.
  const spendingOnly = filters.category !== ALL_CATEGORIES;
  return {
    filename: cashFlowCsvFilename(series, spendingOnly),
    csv: cashFlowCsv(series, spendingOnly),
  };
}
