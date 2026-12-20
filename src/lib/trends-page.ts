import { ledgerNow } from "./calendar";
import { isFixedCategory } from "./budget-view";
import { cashFlowSummary, projectMonthPace, type PaceProjection } from "./cash-flow";
import {
  ALL_CATEGORIES,
  SHARED_PAYER,
  UNCATEGORIZED,
  type SpendingRecord,
} from "./overview-insights";
import { periodMonthKeys, reportTransactionsForMonths, type TrendPeriod } from "./reports";
import { expenseContributionCents } from "./transactions/reimbursement";
import { shiftMonthKey } from "./trends";
import type { Category, RecurringItem } from "./types";

/**
 * One view-model for the merged Trends page in Personal and Groups. Everything
 * on the page comes from the same window, filters and cut-off day, so the
 * headline, chart, list and drill-downs always add up. Pure; cents throughout.
 */

export type TrendsSide = "spending" | "income";
export type TrendsGrouping = "category" | "merchant" | "payer" | "type";
export type TrendsCompare = "previous" | "average" | "lastYear";

export interface TrendsFilters {
  compare: TrendsCompare;
  category: string;
  payer: string;
  /** Month period only: report the month as it stood at the end of this day. */
  throughDate?: string;
}

export const DEFAULT_TRENDS_FILTERS: TrendsFilters = {
  compare: "previous",
  category: ALL_CATEGORIES,
  payer: ALL_CATEGORIES,
};

/** Months averaged by the "average" comparison. */
const AVERAGE_MONTHS = 6;

export interface TrendsDayPoint {
  day: number;
  /** Null after the last reported day: the line stops rather than running flat. */
  currentCents: number | null;
  compareCents: number;
}

export interface TrendsMonthPoint {
  key: string;
  cents: number;
}

export interface TrendsRow {
  /** Stable identity within its grouping; also selects the drill-down. */
  key: string;
  cents: number;
  count: number;
  /** Share of the side's total, 0–100. */
  pct: number;
  /** Like-for-like change against the comparison; null when there is none. */
  deltaCents: number | null;
}

function daysInMonth(key: string): number {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const dateOf = (row: SpendingRecord) => row.occurredAt.slice(0, 10);
const dayOf = (row: SpendingRecord) => Number(row.occurredAt.slice(8, 10));

const centsOf = (row: SpendingRecord) =>
  row.isIncome ? row.amountCents : expenseContributionCents(row);

const sum = (rows: SpendingRecord[]) => rows.reduce((total, row) => total + centsOf(row), 0);

/** The windows this period is measured against. Year to date compares with the
 * same months a year earlier, not the equal-length run just before January. */
export function comparisonWindows(
  period: TrendPeriod,
  month: string,
  compare: TrendsCompare,
): string[][] {
  const keys = periodMonthKeys(period, month);
  const back = (months: number) => keys.map((key) => shiftMonthKey(key, -months));
  if (compare === "average" && period === "month")
    return Array.from({ length: AVERAGE_MONTHS }, (_, index) => back(index + 1));
  return [back(compare === "lastYear" || period === "ytd" ? 12 : keys.length)];
}

export function activeFilterCount(
  filters: TrendsFilters,
  period: TrendPeriod,
  month: string,
): number {
  return (
    Number(
      filters.compare !== "previous" && (filters.compare !== "average" || period === "month"),
    ) +
    Number(filters.category !== ALL_CATEGORIES) +
    Number(filters.payer !== ALL_CATEGORIES) +
    Number(period === "month" && !!filters.throughDate?.startsWith(month))
  );
}

export interface TrendsPageInput {
  transactions: SpendingRecord[];
  period: TrendPeriod;
  month: string;
  side: TrendsSide;
  filters?: TrendsFilters;
  now?: Date;
}

export function buildTrendsPage({
  transactions,
  period,
  month,
  side,
  filters = DEFAULT_TRENDS_FILTERS,
  now = ledgerNow(),
}: TrendsPageInput) {
  const keys = periodMonthKeys(period, month);
  const today = now.toISOString().slice(0, 10);
  const live = month === today.slice(0, 7);
  const throughDate =
    period === "month" && filters.throughDate?.startsWith(month) ? filters.throughDate : undefined;

  const matches = (row: SpendingRecord) =>
    (filters.payer === ALL_CATEGORIES || (row.payerId ?? SHARED_PAYER) === filters.payer) &&
    // Income has no spending category, so a category filter narrows spending only.
    (filters.category === ALL_CATEGORIES ||
      row.isIncome ||
      (row.categoryId ?? UNCATEGORIZED) === filters.category);
  const scoped = transactions.filter(matches);
  const rows = reportTransactionsForMonths(scoped, keys).filter(
    (row) => !throughDate || dateOf(row) <= throughDate,
  );
  const onSide = (row: SpendingRecord) => row.isIncome === (side === "income");
  const sideRows = rows.filter(onSide);

  // A partly finished month is compared with the same stretch of the earlier
  // one. On its last day it is complete, so the whole earlier month counts.
  const lastDay = throughDate ? Number(throughDate.slice(8)) : live ? now.getUTCDate() : null;
  const cutoffDay = lastDay !== null && lastDay < daysInMonth(month) ? lastDay : null;
  const toDate = (list: SpendingRecord[], windowKeys: string[]) => {
    const last = windowKeys[windowKeys.length - 1];
    return cutoffDay === null
      ? list
      : list.filter((row) => row.occurredAt.slice(0, 7) !== last || dayOf(row) <= cutoffDay);
  };

  const windows = comparisonWindows(period, month, filters.compare);
  const compareRows = windows.map((window) =>
    reportTransactionsForMonths(scoped, window).filter(onSide),
  );
  const hasComparison = compareRows.some((list) => list.length > 0);
  const compareToDate = compareRows.map((list, index) => toDate(list, windows[index]));
  const currentToDate = toDate(sideRows, keys);

  const incomeCents = sum(rows.filter((row) => row.isIncome));
  const spendingCents = sum(rows.filter((row) => !row.isIncome));
  const totalCents = side === "income" ? incomeCents : spendingCents;
  const toDateCents = sum(currentToDate);
  const compareCents = Math.round(
    compareToDate.reduce((total, list) => total + sum(list), 0) / windows.length,
  );

  const futureRows = throughDate ? [] : sideRows.filter((row) => dateOf(row) > today);

  return {
    period,
    month,
    side,
    keys,
    rows,
    sideRows,
    currentToDate,
    compareToDate,
    summary: cashFlowSummary({ incomeCents, expenseCents: spendingCents }),
    totalCents,
    /** The window is still running, so its total can grow. */
    live: live && !throughDate,
    comparison: {
      windows,
      cutoffDay,
      averaged: windows.length > 1,
      cents: compareCents,
      deltaCents: hasComparison ? toDateCents - compareCents : null,
    },
    future: { count: futureRows.length, cents: sum(futureRows) },
    days: period === "month" ? dayPoints(sideRows, compareRows, month, windows, cutoffDay) : null,
    months:
      period === "month"
        ? null
        : keys.map((key) => ({
            key,
            cents: sum(sideRows.filter((row) => row.occurredAt.startsWith(key))),
          })),
    pace: side === "spending" && period === "month" && !throughDate ? pace() : null,
  };

  /** Straight-line estimate from spending so far. Entries already recorded for
   * later this month are certain, so the estimate never falls below them. */
  function pace(): PaceProjection | null {
    const projection = projectMonthPace({ key: month, expenseCents: toDateCents }, now);
    return projection && toDateCents > 0
      ? {
          ...projection,
          projectedExpenseCents: Math.max(projection.projectedExpenseCents, totalCents),
        }
      : null;
  }
}

export type TrendsPageModel = ReturnType<typeof buildTrendsPage>;

/** Running totals by day. The axis covers the longer month, so a 31-day
 * comparison is never cut short under a 28-day one. */
function dayPoints(
  current: SpendingRecord[],
  compare: SpendingRecord[][],
  month: string,
  windows: string[][],
  cutoffDay: number | null,
): TrendsDayPoint[] {
  const days = Math.max(daysInMonth(month), ...windows.map(([key]) => daysInMonth(key)));
  const running = (rows: SpendingRecord[]) => {
    const totals = Array.from({ length: days }, () => 0);
    for (const row of rows) totals[dayOf(row) - 1] += centsOf(row);
    for (let index = 1; index < days; index += 1) totals[index] += totals[index - 1];
    return totals;
  };
  const currentTotals = running(current);
  const compareTotals = compare.map(running);
  const extent = cutoffDay ?? daysInMonth(month);
  return currentTotals.map((cents, index) => ({
    day: index + 1,
    currentCents: index < extent ? cents : null,
    compareCents: Math.round(
      compareTotals.reduce((total, series) => total + series[index], 0) / compareTotals.length,
    ),
  }));
}

export interface TrendsGroupingContext {
  categories: Category[];
  recurring: RecurringItem[];
}

/** Identity of a record within a grouping. An empty key means "not assigned";
 * the view supplies its translated name. */
export function trendsRowKey(
  row: SpendingRecord,
  grouping: TrendsGrouping,
  { categories, recurring }: TrendsGroupingContext,
): string {
  if (grouping === "merchant") return row.merchant.trim() || row.categoryName;
  if (grouping === "payer") return row.payerId ?? SHARED_PAYER;
  if (grouping === "type") {
    const budgetGroup = categories.find((category) => category.id === row.categoryId)?.budgetGroup;
    const category = { id: row.categoryId, name: row.categoryName, budgetGroup };
    return isFixedCategory(category, recurring) ? "fixed" : "flexible";
  }
  return row.isIncome ? (row.incomeSourceName ?? "") : row.categoryName;
}

/** "Where it went": amounts cover the whole window and add up to the headline;
 * changes use the same cut-off day as the headline's own comparison. */
export function trendsRows(
  page: TrendsPageModel,
  grouping: TrendsGrouping,
  context: TrendsGroupingContext,
): TrendsRow[] {
  const tally = (rows: SpendingRecord[]) => {
    const totals = new Map<string, { cents: number; count: number }>();
    for (const row of rows) {
      const key = trendsRowKey(row, grouping, context);
      const entry = totals.get(key) ?? { cents: 0, count: 0 };
      totals.set(key, { cents: entry.cents + centsOf(row), count: entry.count + 1 });
    }
    return totals;
  };
  const full = tally(page.sideRows);
  const current = tally(page.currentToDate);
  const compare = tally(page.compareToDate.flat());
  const windows = page.comparison.windows.length;
  const compared = page.comparison.deltaCents !== null;
  return [...new Set([...full.keys(), ...compare.keys()])]
    .map((key) => {
      const cents = full.get(key)?.cents ?? 0;
      const before = Math.round((compare.get(key)?.cents ?? 0) / windows);
      return {
        key,
        cents,
        count: full.get(key)?.count ?? 0,
        pct: page.totalCents > 0 ? Math.min(100, Math.max(0, (cents / page.totalCents) * 100)) : 0,
        deltaCents: compared ? (current.get(key)?.cents ?? 0) - before : null,
      };
    })
    .filter((row) => row.count > 0 || row.deltaCents)
    .sort((a, b) => b.cents - a.cents || Math.abs(b.deltaCents ?? 0) - Math.abs(a.deltaCents ?? 0));
}
