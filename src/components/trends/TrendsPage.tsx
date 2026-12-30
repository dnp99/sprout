"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SpendingReportTransactions } from "@/components/shared/SpendingReportTransactions";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useFormatters } from "@/i18n/useFormatters";
import { downloadTextFile } from "@/lib/download";
import {
  ALL_CATEGORIES,
  UNCATEGORIZED,
  type SpendingPayer,
  type SpendingRecord,
} from "@/lib/overview-insights";
import { moneyFlow } from "@/lib/money-flow";
import { averageMonthCents, spendingBars } from "@/lib/spending-bars";
import { placeNames } from "@/lib/places";
import { recordName } from "@/lib/record-name";
import { compareRecordOrder } from "@/lib/record-order";
import { expenseContributionCents } from "@/lib/transactions/reimbursement";
import { trendsCsv } from "@/lib/trends-export";
import { categoryHistory } from "@/lib/trends-history";
import {
  activeFilters,
  buildTrendsPage,
  DEFAULT_TRENDS_FILTERS,
  trendsPartKey,
  trendsPartRows,
  trendsRowCategory,
  trendsRowHas,
  trendsRows,
  type TrendsGrouping,
  type TrendsPageModel,
  type TrendsSide,
  type TrendsView,
} from "@/lib/trends-page";
import type { Category, RecurringItem } from "@/lib/types";
import { CategoryHistory } from "./CategoryHistory";
import { TrendsBreakdown } from "./TrendsBreakdown";
import { TrendsChart, type TrendsChartKind, type TrendsChartProps } from "./TrendsChart";
import { TrendsFigures, type TrendsFigure } from "./TrendsFigures";
import { TrendsFilterChips } from "./TrendsFilterChips";
import { TrendsFilterDialog } from "./TrendsFilterDialog";
import { FullRing, TrendsFullScreen } from "./TrendsFullScreen";
import { TrendsHero } from "./TrendsHero";
import { TrendsSpots } from "./TrendsSpots";
import { TrendsToolbar, type TrendsScope } from "./TrendsToolbar";
import { FULL_PIE_SLICES, PIE_SLICES } from "./trends-ui";
import { useTrendsLabels } from "./useTrendsLabels";

type Selection = "side" | "other" | "net" | { grouping: TrendsGrouping; key: string };

/** The whole Trends page for both ledgers and every screen size. Each ledger
 * passes its own records and owns its dates; nothing here reads Personal state. */
export function TrendsPage({
  transactions,
  categories,
  recurring,
  payers,
  period,
  month,
  side: chosenView,
  onScopeChange,
  onSideChange,
  loading = false,
  groupFigures,
  onAddIncome,
}: TrendsScope & {
  transactions: SpendingRecord[];
  categories: Category[];
  recurring: RecurringItem[];
  /** Groups only: enables the "Paid by" filter and list. */
  payers?: SpendingPayer[];
  side: TrendsView;
  onScopeChange: (scope: TrendsScope) => void;
  onSideChange: (side: TrendsView) => void;
  loading?: boolean;
  /** Groups show the viewer's own share and payments in place of net and saved. */
  groupFigures?: TrendsFigure[];
  /** Personal only: starts an income entry when the period has none. */
  onAddIncome?: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const overview = useTranslations("overview");
  const budget = useTranslations("budget");
  const fmt = useFormatters();
  const [filters, setFilters] = useState(DEFAULT_TRENDS_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chosenGrouping, setGrouping] = useState<TrendsGrouping>("category");
  const [selection, setSelection] = useState<Selection | null>(null);
  /** Kept here so stepping through months leaves the same parents open. */
  const [openFamilies, setOpenFamilies] = useState<string[]>([]);
  const [openFlow, setOpenFlow] = useState<string[]>([]);
  const [fullScreen, setFullScreen] = useState<TrendsChartKind | "ring" | null>(null);

  /** One category: a spending report, whichever side was chosen before. */
  const focused = filters.category !== ALL_CATEGORIES;
  const side: TrendsSide = chosenView === "income" && !focused ? "income" : "spending";
  const page = useMemo(
    () => buildTrendsPage({ transactions, period, month, side, filters, categories }),
    [transactions, period, month, side, filters, categories],
  );
  // Both needs income to set spending against, and one category's spending is not
  // the other half of it. The choice itself is kept for when it applies again.
  const comparable = !focused && page.summary.incomeCents > 0;
  const view = chosenView === "both" && comparable ? "both" : side;
  const quiet = !page.sideRows.length && page.comparison.deltaCents === null;
  const parts = useMemo(
    () => (focused ? trendsPartRows(page, { categories, recurring }) : []),
    [focused, page, categories, recurring],
  );
  // Fixed or flexible describes spending only; income falls back to its sources.
  // A category with nothing to split it into goes straight to its places.
  const byCategory = !focused || parts.length > 0;
  const grouping =
    side === "income" && chosenGrouping === "type"
      ? "category"
      : chosenGrouping === "category" && !byCategory
        ? "merchant"
        : chosenGrouping;
  const rows = useMemo(
    () =>
      grouping === "category" && parts.length
        ? parts
        : trendsRows(page, grouping, { categories, recurring }),
    [page, grouping, parts, categories, recurring],
  );
  // The card gathers small strands; full screen names them all.
  const flows = useMemo(() => {
    if (view !== "both") return null;
    const spent = trendsRows(page, "category", { categories, recurring });
    return { card: moneyFlow(page, spent), full: moneyFlow(page, spent, true) };
  }, [view, page, categories, recurring]);
  // As with the flow, full screen has room to name more of them.
  const layered = useMemo(() => {
    if (view !== "spending" || !page.months) return null;
    const context = { categories, recurring };
    const spent = parts.length ? parts : trendsRows(page, "category", context);
    const keyOf = parts.length ? (row: SpendingRecord) => trendsPartKey(row, context) : undefined;
    const unfinished = page.comparison.cutoffDay === null ? null : page.month;
    const averageCents = averageMonthCents(page.months, transactions, unfinished);
    const upTo = (slices: number) => ({
      ...spendingBars(page, spent, context, slices, keyOf),
      averageCents,
    });
    return { card: upTo(PIE_SLICES), full: upTo(FULL_PIE_SLICES) };
  }, [view, page, parts, transactions, categories, recurring]);
  // Comparison records too: a place can be listed only for what it dropped.
  const places = useMemo(
    () => placeNames([...page.sideRows, ...page.compareToDate.flat()]),
    [page],
  );

  const categoryOf = (key: string, by = grouping) =>
    by === "category" && side === "spending"
      ? trendsRowCategory(key, categories)
      : { category: undefined, own: false };
  const nameOf = (key: string, by = grouping) => {
    if (by === "type") return t(key === "fixed" ? "fixed" : "flexible");
    if (by === "payer") return payers?.find((row) => row.id === key)?.name ?? key;
    const { category, own } = categoryOf(key, by);
    if (category) return own ? budget("generalAmount", { name: category.name }) : category.name;
    if (key) return by === "merchant" ? recordName(places.get(key) ?? key, fmt.locale) : key;
    return side === "income" ? trends("unassignedIncome") : overview("categoryUncategorized");
  };
  const categoryName = (key: string, within = parts.length > 0) => {
    const name = nameOf(key, "category");
    const { category, own } = categoryOf(key, "category");
    const parent = categories.find((row) => row.id === category?.parentId);
    // A group's subcategory is labelled with its parent, shown just above it.
    return within && !own && parent ? name.replace(`${parent.name} / `, "") : name;
  };
  const filteredName = focused
    ? nameOf(filters.category === UNCATEGORIZED ? "" : filters.category, "category")
    : "";
  const labels = useTrendsLabels(page, filteredName);
  const groupings: { value: TrendsGrouping; label: string }[] = [
    ...(byCategory
      ? [
          {
            value: "category" as const,
            label: t(
              side === "income"
                ? "groupSources"
                : focused
                  ? "groupSubcategories"
                  : "groupCategories",
            ),
          },
        ]
      : []),
    { value: "merchant", label: t("groupPlaces") },
    ...(payers
      ? [
          {
            value: "payer" as const,
            label: t(side === "income" ? "groupReceived" : "groupPayers"),
          },
        ]
      : []),
    ...(side === "spending" ? [{ value: "type" as const, label: t("groupTypes") }] : []),
  ];
  const exportCsv = (chosen = filters) => {
    const file = trendsCsv({ transactions, filters: chosen, categories, period, month });
    downloadTextFile(file.filename, file.csv);
  };
  // Share and payment figures describe whole months, and income has no category.
  const narrowed =
    focused ||
    (!!groupFigures &&
      (filters.payer !== ALL_CATEGORIES ||
        (period === "month" && !!filters.throughDate?.startsWith(month))));

  const chart: TrendsChartProps = {
    page,
    labels,
    flow: flows?.card ?? null,
    spending: layered?.card ?? null,
    categoryName,
    openKeys: openFlow,
    onOpenKeysChange: setOpenFlow,
    onOpen: setSelection,
    onOpenCategory: (key) => setSelection({ grouping: "category", key }),
    onOpenMonth: (key) => {
      setFullScreen(null);
      onScopeChange({ period: "month", month: key });
    },
  };
  const list = {
    side,
    rows,
    grouping,
    nameOf: (key: string) => (grouping === "category" ? categoryName(key) : nameOf(key)),
    partName: (key: string) => categoryName(key, true),
    emojiOf: (key: string) => categoryOf(key).category?.emoji,
    openFamilies,
    onOpenFamiliesChange: setOpenFamilies,
    onOpen: (key: string) => setSelection({ grouping, key }),
  };
  const groupingName = groupings.find(({ value }) => value === grouping)?.label;
  const fullScreenTitle = {
    flow: t("chartMoneyFlow"),
    months: t("chartMonths"),
    side: view === "both" ? t("chartDays") : labels.headline,
    ring: t("whereItWent"),
  };

  return (
    <div
      className="trends-page mx-auto grid w-full max-w-[1200px] gap-3 lg:gap-4"
      data-workspace="trends"
    >
      <TrendsToolbar
        period={period}
        month={month}
        onScopeChange={onScopeChange}
        activeFilters={activeFilters(filters, period, month).length}
        onOpenFilters={() => setFiltersOpen(true)}
        onExport={() => exportCsv()}
      />
      <TrendsFilterChips
        filters={filters}
        period={period}
        month={month}
        categoryName={filteredName}
        payers={payers}
        onChange={setFilters}
      />
      {loading ? (
        <SkeletonRows rows={6} />
      ) : (
        // One column everywhere, so every chart has the full width.
        <>
          <TrendsHero
            chart={chart}
            view={view}
            comparable={comparable}
            switchable={!focused}
            quiet={quiet}
            figures={
              !narrowed && (
                <TrendsFigures
                  page={page}
                  both={view === "both"}
                  groupFigures={groupFigures}
                  onAddIncome={onAddIncome}
                  onOpen={setSelection}
                />
              )
            }
            onSideChange={onSideChange}
            onExpand={setFullScreen}
          />
          {/* The main card says when there is nothing; empty cards would repeat it. */}
          {!quiet && (
            <TrendsBreakdown
              // A long list folds again when the report underneath it changes.
              key={`${period}:${month}:${side}:${grouping}`}
              list={list}
              totalCents={page.totalCents}
              groupings={groupings}
              onGroupingChange={setGrouping}
              onExpand={() => setFullScreen("ring")}
            />
          )}
          {!quiet && side === "spending" && (
            <TrendsSpots
              rows={page.sideRows}
              range={labels.range}
              months={page.keys.length}
              groupLedger={!!payers}
            />
          )}
        </>
      )}
      {filtersOpen && (
        <TrendsFilterDialog
          filters={filters}
          period={period}
          month={month}
          categories={categories}
          payers={payers}
          onApply={setFilters}
          onExport={exportCsv}
          onClose={() => setFiltersOpen(false)}
        />
      )}
      {/* Before the records, which open on top of it. */}
      {fullScreen && (
        <TrendsFullScreen
          title={fullScreenTitle[fullScreen]}
          subtitle={
            fullScreen === "ring"
              ? `${groupingName} · ${labels.range}`
              : fullScreen === "side"
                ? `${labels.range} · ${fmt.money(page.totalCents)}`
                : labels.range
          }
          onClose={() => setFullScreen(null)}
        >
          {fullScreen === "ring" ? (
            <FullRing {...list} totalCents={page.totalCents} />
          ) : (
            <TrendsChart
              full
              kind={fullScreen}
              {...chart}
              flow={flows?.full ?? null}
              spending={layered?.full ?? null}
            />
          )}
        </TrendsFullScreen>
      )}
      {selection && (
        <SpendingReportTransactions
          {...selected(selection)}
          range={labels.range}
          onClose={() => setSelection(null)}
          groupLedger={!!payers}
        >
          {historyOf(selection)}
        </SpendingReportTransactions>
      )}
    </div>
  );

  /** How a category's month compares with its recent ones, once it has any. */
  function historyOf(choice: Selection) {
    if (typeof choice !== "object" || choice.grouping !== "category" || side === "income")
      return null;
    const history = categoryHistory({ transactions, month, side, filters }, choice.key, {
      categories,
      recurring,
    });
    return history.worthShowing ? (
      <CategoryHistory
        history={history}
        name={nameOf(choice.key, "category")}
        ranged={period !== "month"}
      />
    ) : null;
  }

  /** The records behind a number: same window and filters as the number itself. */
  function selected(choice: Selection) {
    const list = recordsFor(page, choice, (row, picked) =>
      trendsRowHas(row, picked.key, picked.grouping, { categories, recurring }),
    );
    const total = list.reduce(
      (cents, row) =>
        cents +
        (choice === "net" || row.isIncome ? row.amountCents : expenseContributionCents(row)),
      0,
    );
    const income = choice === "other" ? side === "spending" : side === "income";
    const title =
      typeof choice === "object"
        ? nameOf(choice.key, choice.grouping)
        : choice === "net"
          ? trends("net")
          : trends(income ? "totalIncome" : "totalSpending");
    return { title, rows: list, total: fmt.money(total, { signed: choice === "net" }) };
  }
}

function recordsFor(
  page: TrendsPageModel,
  choice: Selection,
  has: (row: SpendingRecord, picked: Exclude<Selection, string>) => boolean,
): SpendingRecord[] {
  const list =
    choice === "net"
      ? page.rows
      : choice === "other"
        ? page.rows.filter((row) => row.isIncome === (page.side === "spending"))
        : choice === "side"
          ? page.sideRows
          : page.sideRows.filter((row) => has(row, choice));
  return [...list].sort((a, b) =>
    compareRecordOrder({ ...a, date: a.occurredAt }, { ...b, date: b.occurredAt }),
  );
}
