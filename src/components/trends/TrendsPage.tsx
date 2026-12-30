"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SpendingReportTransactions } from "@/components/shared/SpendingReportTransactions";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useFormatters } from "@/i18n/useFormatters";
import { cashFlowCsv, cashFlowCsvFilename, monthlyCashFlow } from "@/lib/cash-flow";
import { downloadTextFile } from "@/lib/download";
import { ALL_CATEGORIES, type SpendingPayer, type SpendingRecord } from "@/lib/overview-insights";
import { moneyFlow } from "@/lib/money-flow";
import { placeNames } from "@/lib/places";
import { recordName } from "@/lib/record-name";
import { compareRecordOrder } from "@/lib/record-order";
import { periodMonthKeys } from "@/lib/reports";
import { expenseContributionCents } from "@/lib/transactions/reimbursement";
import { categoryHistory } from "@/lib/trends-history";
import {
  activeFilterCount,
  buildTrendsPage,
  DEFAULT_TRENDS_FILTERS,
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
import { TrendsFigures, type TrendsFigure } from "./TrendsFigures";
import { TrendsFilterDialog } from "./TrendsFilterDialog";
import { TrendsHero } from "./TrendsHero";
import { TrendsSpots } from "./TrendsSpots";
import { TrendsToolbar, type TrendsScope } from "./TrendsToolbar";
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

  const side: TrendsSide = chosenView === "income" ? "income" : "spending";
  // Fixed or flexible describes spending only; income falls back to its sources.
  const grouping = side === "income" && chosenGrouping === "type" ? "category" : chosenGrouping;
  const page = useMemo(
    () => buildTrendsPage({ transactions, period, month, side, filters, categories }),
    [transactions, period, month, side, filters, categories],
  );
  // Both needs income to set spending against, and one category's spending is not
  // the other half of it. The choice itself is kept for when it applies again.
  const comparable = filters.category === ALL_CATEGORIES && page.summary.incomeCents > 0;
  const view = chosenView === "both" && !comparable ? "spending" : chosenView;
  const rows = useMemo(
    () => trendsRows(page, grouping, { categories, recurring }),
    [page, grouping, categories, recurring],
  );
  const flow = useMemo(
    () =>
      view === "both"
        ? moneyFlow(page, trendsRows(page, "category", { categories, recurring }))
        : null,
    [view, page, categories, recurring],
  );
  const labels = useTrendsLabels(page);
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
  const categoryName = (key: string, within = false) => {
    const name = nameOf(key, "category");
    const { category, own } = categoryOf(key, "category");
    const parent = categories.find((row) => row.id === category?.parentId);
    // A group's subcategory is labelled with its parent, shown just above it.
    return within && !own && parent ? name.replace(`${parent.name} / `, "") : name;
  };
  const groupings: { value: TrendsGrouping; label: string }[] = [
    { value: "category", label: t(side === "income" ? "groupSources" : "groupCategories") },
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
  const exportCsv = () => {
    // A single month exports its six-month run-up; ranges export themselves.
    const keys = periodMonthKeys(period === "month" ? "6m" : period, month);
    const series = monthlyCashFlow(transactions, keys);
    downloadTextFile(cashFlowCsvFilename(series), cashFlowCsv(series));
  };
  // Share and payment figures describe whole months, and income has no category.
  const narrowed =
    filters.category !== ALL_CATEGORIES ||
    (!!groupFigures &&
      (filters.payer !== ALL_CATEGORIES ||
        (period === "month" && !!filters.throughDate?.startsWith(month))));

  return (
    <div className="trends-page grid gap-3 lg:gap-4" data-workspace="trends">
      <TrendsToolbar
        period={period}
        month={month}
        onScopeChange={onScopeChange}
        activeFilters={activeFilterCount(filters, period, month)}
        onOpenFilters={() => setFiltersOpen(true)}
        onExport={exportCsv}
      />
      {loading ? (
        <SkeletonRows rows={6} />
      ) : (
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-4">
          <div className="grid min-w-0 gap-3 lg:gap-4">
            <TrendsHero
              page={page}
              labels={labels}
              view={view}
              comparable={comparable}
              flow={flow}
              categoryName={categoryName}
              onOpenCategory={(key) => setSelection({ grouping: "category", key })}
              groupLedger={!!payers}
              onSideChange={onSideChange}
              onOpen={setSelection}
              onOpenMonth={(key) => onScopeChange({ period: "month", month: key })}
            />
            {!narrowed && (
              <TrendsFigures
                page={page}
                both={view === "both"}
                groupFigures={groupFigures}
                onAddIncome={onAddIncome}
                onOpenOther={() => setSelection("other")}
                onOpenNet={() => setSelection("net")}
              />
            )}
          </div>
          {/* Phones list it before Frequent spots; desktop gives it the second column. */}
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <TrendsBreakdown
              // A long list folds again when the report underneath it changes.
              key={`${period}:${month}:${side}:${grouping}`}
              side={side}
              rows={rows}
              totalCents={page.totalCents}
              grouping={grouping}
              groupings={groupings}
              onGroupingChange={setGrouping}
              nameOf={nameOf}
              partName={(key) => categoryName(key, true)}
              emojiOf={(key) => categoryOf(key).category?.emoji}
              openFamilies={openFamilies}
              onOpenFamiliesChange={setOpenFamilies}
              onOpen={(key) => setSelection({ grouping, key })}
            />
          </div>
          {side === "spending" && (
            <TrendsSpots
              rows={page.sideRows}
              range={labels.range}
              months={page.keys.length}
              groupLedger={!!payers}
            />
          )}
        </div>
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
