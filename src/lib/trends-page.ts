import { ledgerNow } from "./calendar";
import { isFixedCategory } from "./budget-view";
import { cashFlowSummary } from "./cash-flow";
import {
  ALL_CATEGORIES,
  SHARED_PAYER,
  UNCATEGORIZED,
  type SpendingRecord,
} from "./overview-insights";
import { placeKey } from "./places";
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
/** What the main card shows; "both" sets the two sides against each other. */
export type TrendsView = TrendsSide | "both";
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

/** One month's income against its spending. */
export interface TrendsFlowPoint {
  key: string;
  incomeCents: number;
  spendingCents: number;
  netCents: number;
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
  /** A parent category's own spending and its subcategories, which add up to it. */
  parts?: TrendsRow[];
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

/** "Count up to", when it applies: one month at a time, and only its own month. */
export function throughDateOf(
  { throughDate }: TrendsFilters,
  period: TrendPeriod,
  month: string,
): string | undefined {
  return period === "month" && throughDate?.startsWith(month) ? throughDate : undefined;
}

/** The filters that change this report, in the order they are listed. */
export function activeFilters(
  filters: TrendsFilters,
  period: TrendPeriod,
  month: string,
): (keyof TrendsFilters)[] {
  const { compare } = filters;
  return [
    ...(filters.category !== ALL_CATEGORIES ? (["category"] as const) : []),
    ...(filters.payer !== ALL_CATEGORIES ? (["payer"] as const) : []),
    ...(throughDateOf(filters, period, month) ? (["throughDate"] as const) : []),
    // Year to date is always set against last year, so choosing it changes nothing.
    ...((compare === "average" && period === "month") ||
    (compare === "lastYear" && period !== "ytd")
      ? (["compare"] as const)
      : []),
  ];
}

export interface TrendsPageInput {
  transactions: SpendingRecord[];
  period: TrendPeriod;
  month: string;
  side: TrendsSide;
  filters?: TrendsFilters;
  /** Lets a filter on a parent category cover its subcategories. */
  categories?: Category[];
  now?: Date;
}

/** Who paid and which category; a parent stands for its whole family, as in its row. */
export function matchesFilters(filters: TrendsFilters, categories: Category[]) {
  const family = new Set([
    filters.category,
    ...categories.filter((c) => c.parentId === filters.category).map((c) => c.id),
  ]);
  return (row: SpendingRecord) =>
    (filters.payer === ALL_CATEGORIES || (row.payerId ?? SHARED_PAYER) === filters.payer) &&
    // Income has no spending category, so a category filter narrows spending only.
    (filters.category === ALL_CATEGORIES ||
      row.isIncome ||
      family.has(row.categoryId ?? UNCATEGORIZED));
}

export function buildTrendsPage({
  transactions,
  period,
  month,
  side,
  filters = DEFAULT_TRENDS_FILTERS,
  categories = [],
  now = ledgerNow(),
}: TrendsPageInput) {
  const keys = periodMonthKeys(period, month);
  const today = now.toISOString().slice(0, 10);
  const live = month === today.slice(0, 7);
  const throughDate = throughDateOf(filters, period, month);

  const scoped = transactions.filter(matchesFilters(filters, categories));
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
    /** Null for one month, which has no other month to stand beside. */
    flow: period === "month" ? null : keys.map((key) => flowPoint(rows, key)),
  };
}

function flowPoint(rows: SpendingRecord[], key: string): TrendsFlowPoint {
  const month = rows.filter((row) => row.occurredAt.startsWith(key));
  const incomeCents = sum(month.filter((row) => row.isIncome));
  const spendingCents = sum(month.filter((row) => !row.isIncome));
  return { key, incomeCents, spendingCents, netCents: incomeCents - spendingCents };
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

/** Marks the part of a parent category that was filed on the parent itself. */
const OWN = "own:";

/** The category a row stands for, and whether it is only a parent's own part. */
export function trendsRowCategory(key: string, categories: Category[]) {
  const own = key.startsWith(OWN);
  const id = own ? key.slice(OWN.length) : key;
  return { category: categories.find((c) => c.id === id), own };
}

/** Identity of a record within a grouping. An empty key means "not assigned";
 * the view supplies its translated name. Spending in a subcategory belongs to its
 * parent's row, as it does in Budget. */
export function trendsRowKey(
  row: SpendingRecord,
  grouping: TrendsGrouping,
  { categories, recurring }: TrendsGroupingContext,
): string {
  if (grouping === "merchant") return placeKey(row);
  if (grouping === "payer") return row.payerId ?? SHARED_PAYER;
  if (grouping === "type") {
    const budgetGroup = categories.find((category) => category.id === row.categoryId)?.budgetGroup;
    const category = { id: row.categoryId, name: row.categoryName, budgetGroup };
    return isFixedCategory(category, recurring) ? "fixed" : "flexible";
  }
  if (row.isIncome) return row.incomeSourceName ?? "";
  const category = categories.find((c) => c.id === row.categoryId);
  if (!category) return row.categoryName;
  return categories.some((c) => c.id === category.parentId) ? category.parentId! : category.id;
}

/** Identity of a record inside its parent's row. */
export function trendsPartKey(row: SpendingRecord, context: TrendsGroupingContext): string {
  const parent = trendsRowKey(row, "category", context);
  return row.isIncome || row.categoryId === parent ? OWN + parent : (row.categoryId ?? parent);
}

/** Whether a record is behind a row or one of its parts. */
export function trendsRowHas(
  row: SpendingRecord,
  key: string,
  grouping: TrendsGrouping,
  context: TrendsGroupingContext,
): boolean {
  return (
    trendsRowKey(row, grouping, context) === key ||
    (grouping === "category" && trendsPartKey(row, context) === key)
  );
}

/** "Where it went": amounts cover the whole window and add up to the headline;
 * changes use the same cut-off day as the headline's own comparison. */
export function trendsRows(
  page: TrendsPageModel,
  grouping: TrendsGrouping,
  context: TrendsGroupingContext,
): TrendsRow[] {
  const rows = tallyRows(page, (row) => trendsRowKey(row, grouping, context));
  if (grouping !== "category" || page.side === "income") return rows;
  return rows.map((row) => {
    const parts = tallyRows(
      page,
      (record) => trendsPartKey(record, context),
      (record) => trendsRowKey(record, grouping, context) === row.key,
    );
    // A category without subcategories in use is one plain row.
    return parts.some((part) => trendsRowCategory(part.key, context.categories).category?.parentId)
      ? { ...row, parts }
      : row;
  });
}

/** What one category is made of, for a page filtered to it: its subcategories and
 * its own part, as rows. Empty when that would only repeat the total. */
export function trendsPartRows(page: TrendsPageModel, context: TrendsGroupingContext): TrendsRow[] {
  const rows = tallyRows(page, (row) => trendsPartKey(row, context));
  return rows.length > 1 ? rows : [];
}

function tallyRows(
  page: TrendsPageModel,
  keyOf: (row: SpendingRecord) => string,
  include: (row: SpendingRecord) => boolean = () => true,
): TrendsRow[] {
  const tally = (rows: SpendingRecord[]) => {
    const totals = new Map<string, { cents: number; count: number }>();
    for (const row of rows) {
      if (!include(row)) continue;
      const key = keyOf(row);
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
