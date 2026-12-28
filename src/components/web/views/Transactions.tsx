"use client";
import { Pill } from "@/components/ui/Pill";
import { categoryLabel } from "@/lib/categories/labels";
import { BusinessActivitySummary } from "@/components/shared/BusinessActivity";
import { useBusinessLedger } from "@/hooks/useBusinessLedger";
import { hiddenSelectionCount, toggleSelection } from "@/lib/transactions/selection";
import { useScopedSelection } from "@/hooks/useScopedSelection";
import { useOriginMatch } from "@/hooks/useOriginMatch";
import { useBankPending } from "@/hooks/useBankPending";
import { useCategoryRail } from "@/hooks/useCategoryRail";

import { DesktopTransactionList } from "@/components/web/DesktopTransactionList";
import { TransactionColumns } from "@/components/web/TransactionColumns";
import { TransactionTools } from "@/components/shared/TransactionTools";
import { TransactionTotals } from "@/components/web/TransactionTotals";

import { TransactionTypeIcon } from "@/components/ui/TransactionTypeIcon";

import { EntitySymbol } from "@/components/ui/EntitySymbol";

import { useState } from "react";
import { ArrowRightLeft, Plus, Search } from "lucide-react";
import { DesktopEmpty } from "@/components/web/DesktopEmpty";
import { CategorizeBacklogButton } from "@/components/shared/CategorizeBacklogButton";
import { ReimbursementInfo } from "@/components/shared/ReimbursementInfo";
import { TransactionFilterRail } from "@/components/web/TransactionFilterRail";
import { personalAdvancedReset } from "@/state/transaction-filters";
import { TransactionFilters, amountBoundToCents } from "@/components/web/TransactionFilters";
import { DesktopBulkActions } from "@/components/web/DesktopBulkActions";
import {
  TXN_TYPE_CHIPS,
  filterTransactions,
  sortTransactions,
  type SortKey,
  UNASSIGNED_INCOME_SOURCE,
} from "@/lib/search";
import { resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

export function Transactions() {
  const nav = useTranslations("nav");
  const resetAdd = useStore((s) => s.resetAdd);
  const {
    transactions,
    categories,
    incomeSources,
    viewMonthKey,
    txnQuery,
    webTxnType,
    txnQuickType,
    txnCategory,
    webSortKey,
    webSortDir,
    webDateFrom,
    webTxnSelectedMonth,
    webDateTo,
    txnAmountMin,
    txnAmountMax,
    txnCategoryIds,
    set,
    bulkCategorize,
    bulkSetIncomeSource,
    bulkExclude,
    bulkInclude,
    bulkDelete,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      categories: s.categories,
      incomeSources: s.incomeSources,
      viewMonthKey: s.viewMonthKey,
      txnQuery: s.txnQuery,
      webTxnType: s.webTxnType,
      txnQuickType: s.txnQuickType,
      txnCategory: s.txnCategory,
      webSortKey: s.webSortKey,
      webSortDir: s.webSortDir,
      webDateFrom: s.webDateFrom,
      webTxnSelectedMonth: s.webTxnSelectedMonth,
      webDateTo: s.webDateTo,
      txnAmountMin: s.txnAmountMin,
      txnAmountMax: s.txnAmountMax,
      txnCategoryIds: s.txnCategoryIds,
      set: s.set,
      bulkCategorize: s.bulkCategorize,
      bulkSetIncomeSource: s.bulkSetIncomeSource,
      bulkExclude: s.bulkExclude,
      bulkInclude: s.bulkInclude,
      bulkDelete: s.bulkDelete,
    })),
  );
  const sourceRows = useBusinessLedger();
  const businessId = useStore((s) => s.txnBusinessId);
  const businessPeriod = useStore((s) => s.txnBusinessPeriod);
  const txnOrigin = useStore((s) => s.txnOrigin);
  const origin = useOriginMatch();
  const monthKey = resolveViewMonth(viewMonthKey, transactions);

  // Multi-select for bulk actions (ephemeral UI state).
  const [selected, setSelected] = useScopedSelection(businessId);
  const { collapsed: categoriesCollapsed, toggleCollapsed } = useCategoryRail();
  const [incomeSourceId, setIncomeSourceId] = useState("all");
  // Desktop starts with all dates. Choosing a month keeps browsing and search
  // on that month until the user changes the scope.
  const dateFrom = webDateFrom || undefined;
  const dateTo = webDateTo || undefined;
  const transactionMonthKey =
    !dateFrom &&
    !dateTo &&
    ((businessId !== "all" && businessPeriod === "month") ||
      (businessId === "all" && webTxnSelectedMonth))
      ? monthKey
      : undefined;
  const scopeRows = filterTransactions(
    filterTransactions(sourceRows, {
      businessId,
      origin,
      query: txnQuery,
      type: webTxnType,
      monthKey: transactionMonthKey,
      dateFrom,
      dateTo,
      amountMin: amountBoundToCents(txnAmountMin),
      amountMax: amountBoundToCents(txnAmountMax),
    }),
    { type: txnQuickType },
  );
  const filtered = filterTransactions(scopeRows, {
    categoryIds:
      txnCategoryIds.length > 0 ? txnCategoryIds : txnCategory === "all" ? [] : [txnCategory],
    incomeSourceId:
      webTxnType === "income" && incomeSourceId !== "all" ? incomeSourceId : undefined,
  });
  const rows = sortTransactions(filtered, webSortKey, webSortDir);
  const pending = useBankPending({ allTypes: webTxnType === "all", month: transactionMonthKey });
  // Pending purchases show only under Upcoming, which only date order has.
  const nothing = rows.length === 0 && (pending.length === 0 || webSortKey !== "date");
  // The footer is a cash total for the visible rows. Reimbursements are cash
  // received, so they offset expenses here even though reports never call them income.
  const visibleTotal = filtered
    .filter((transaction) => !transaction.excludeFromBudget)
    .reduce((sum, transaction) => sum + transaction.amountCents, 0);
  const excludedFromTotalCount = filtered.filter(
    (transaction) => transaction.excludeFromBudget,
  ).length;
  const reimbursementsInTotalCount = filtered.filter(
    (transaction) => transaction.kind === "reimbursement" && !transaction.excludeFromBudget,
  ).length;
  const categoryCounts = new Map<string, number>();
  const incomeSourceCounts = new Map<string, number>();
  scopeRows.forEach((txn) => {
    if (txn.categoryId) {
      categoryCounts.set(txn.categoryId, (categoryCounts.get(txn.categoryId) ?? 0) + 1);
    }
    if (txn.isIncome) {
      const sourceId = txn.incomeSourceId ?? UNASSIGNED_INCOME_SOURCE;
      incomeSourceCounts.set(sourceId, (incomeSourceCounts.get(sourceId) ?? 0) + 1);
    }
  });

  const sortBy = (key: SortKey) => {
    if (webSortKey === key) {
      set({ webSortDir: webSortDir === "asc" ? "desc" : "asc" });
    } else {
      set({ webSortKey: key, webSortDir: key === "amount" || key === "date" ? "desc" : "asc" });
    }
  };

  const allVisibleSelected = rows.length > 0 && rows.every((t) => selected.has(t.id));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleMany = (ids: string[]) => setSelected((prev) => toggleSelection(prev, ids));
  const toggleAll = () => toggleMany(rows.map((t) => t.id));
  const clearSelection = () => {
    setSelected(new Set());
  };

  const selectedTransactions = transactions.filter((transaction) => selected.has(transaction.id));

  const t = useTranslations("txns");
  const searchingAllDates = !transactionMonthKey && !dateFrom && !dateTo;
  const totals = (
    <TransactionTotals
      count={filtered.length}
      dateScope={searchingAllDates ? "all" : transactionMonthKey ? "month" : "range"}
      month={monthKey}
      monthlyCount={sourceRows.filter((row) => row.occurredAt.slice(0, 7) === monthKey).length}
      excludedCount={excludedFromTotalCount}
      reimbursementCount={reimbursementsInTotalCount}
      totalCents={visibleTotal}
    />
  );
  return (
    <div
      className={`desktop-transactions mt-[18px] grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-[14px] transition-[grid-template-columns] duration-200 ${
        categoriesCollapsed
          ? "grid-cols-[44px_minmax(0,1fr)]"
          : "grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)]"
      }`}
    >
      {webTxnType === "income" ? (
        <TransactionFilterRail
          key="income"
          title={t("incomeSourcesLabel")}
          description={t("chooseIncomeSource")}
          allLabel={t("allIncomeSources")}
          items={[
            {
              id: UNASSIGNED_INCOME_SOURCE,
              label: t("unassignedIncome"),
              icon: <EntitySymbol emoji="💰" />,
            },
            ...incomeSources.map((source) => ({
              id: source.id,
              label: source.name,
              icon: (
                <span className="text-[16px] leading-none">
                  <EntitySymbol emoji={source.emoji} />
                </span>
              ),
            })),
          ]}
          activeId={incomeSourceId}
          totalCount={scopeRows.length}
          counts={incomeSourceCounts}
          onSelect={setIncomeSourceId}
          collapsed={categoriesCollapsed}
          onToggleCollapsed={toggleCollapsed}
          collapseLabel={t("collapseIncomeSources")}
          expandLabel={t("expandIncomeSources")}
        />
      ) : (
        <TransactionFilterRail
          key="categories"
          title={t("categoriesLabel")}
          description={t("chooseCategory")}
          allLabel={t("allCategories")}
          items={categories.map((category) => ({
            id: category.id,
            label: category.name,
            accessibleLabel: categoryLabel(categories, category),
            parentId: category.parentId,
            icon: (
              <span className="text-[16px] leading-none">
                <EntitySymbol emoji={category.emoji} color={category.color} />
              </span>
            ),
          }))}
          onSelectionChange={(ids) =>
            set({ txnCategory: ids.length === 1 ? ids[0] : "all", txnCategoryIds: ids })
          }
          selectedIds={txnCategoryIds}
          activeId={txnCategory}
          totalCount={scopeRows.length}
          counts={categoryCounts}
          onSelect={(categoryId) =>
            set({
              txnCategory: categoryId,
              txnCategoryIds: categoryId === "all" ? [] : [categoryId],
            })
          }
          collapsed={categoriesCollapsed}
          onToggleCollapsed={toggleCollapsed}
          collapseLabel={t("collapseCategories")}
          expandLabel={t("expandCategories")}
        />
      )}

      <section className="flex h-full min-h-0 min-w-0 flex-col gap-3">
        <TransactionFilters
          desktopToolbar={{
            types: (
              <div
                className="flex flex-wrap items-center gap-[9px]"
                role="group"
                aria-label={t("transactionScope")}
              >
                {TXN_TYPE_CHIPS.filter((chip) =>
                  ["all", "expense", "income"].includes(chip.value),
                ).map((chip) => (
                  <Pill
                    key={chip.value}
                    selected={webTxnType === chip.value}
                    data-filter-kind={chip.value}
                    onClick={() => set({ webTxnType: chip.value })}
                    className="cozy-type-chip"
                  >
                    <TransactionTypeIcon type={chip.value} />
                    {t(chip.labelKey)}
                  </Pill>
                ))}
              </div>
            ),
            primary: (
              <button
                type="button"
                onClick={() => {
                  resetAdd();
                  set({ webAddOpen: true });
                }}
                className="record-create-action inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-3 text-[12.5px] font-semibold text-onprimary"
              >
                <Plus size={16} aria-hidden="true" />
                {nav("addTransaction")}
              </button>
            ),
            tools: (
              <>
                <TransactionTools />
                {businessId === "all" && <CategorizeBacklogButton />}
              </>
            ),
          }}
        />
        <BusinessActivitySummary rows={filtered} />
        {(webTxnType === "reimbursement" || txnQuickType === "reimbursement") && (
          <ReimbursementInfo />
        )}

        {/* Empty state — no transactions at all, or none matching the filters. */}
        {nothing ? (
          <div className="cozy-transaction-table flex min-h-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card">
            {transactions.length === 0 ? (
              <DesktopEmpty
                icon={ArrowRightLeft}
                title={t("emptyTitle")}
                description="Connect an account or import a CSV, and your transactions will show up here."
              >
                <button
                  type="button"
                  onClick={() => set({ webView: "import" })}
                  className="rounded-[10px] bg-primary px-5 py-[11px] text-[13px] font-semibold text-onprimary"
                >
                  Import CSV
                </button>
                <button
                  type="button"
                  onClick={() => set({ webAddOpen: true })}
                  className="rounded-[10px] border border-edge px-5 py-[11px] text-[13px] font-semibold"
                >
                  Add manually
                </button>
              </DesktopEmpty>
            ) : (
              <DesktopEmpty icon={Search} title={t("noMatchTitle")} description={t("noMatchBody")}>
                <button
                  type="button"
                  onClick={() => {
                    setIncomeSourceId("all");
                    set({
                      ...personalAdvancedReset(false),
                      webTxnType:
                        webTxnType === "expense" || webTxnType === "income" ? webTxnType : "all",
                    });
                  }}
                  className="rounded-[10px] bg-primary px-5 py-[11px] text-[13px] font-semibold text-onprimary"
                >
                  Clear filters
                </button>
              </DesktopEmpty>
            )}
            {totals}
          </div>
        ) : (
          <div className="cozy-transaction-table flex min-h-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card">
            {/* The column header and selection actions share one fixed-height
                slot. Swapping content within a stable box avoids covering the
                first row or changing the scroll viewport when selection starts. */}
            <div className="cozy-transaction-head relative z-20 h-[58px] shrink-0 border-b border-edge bg-card">
              {selectedTransactions.length > 0 ? (
                <div className="flex h-full items-center px-3">
                  <DesktopBulkActions
                    selectedTransactions={selectedTransactions}
                    hiddenCount={hiddenSelectionCount(
                      selected,
                      rows.map((row) => row.id),
                    )}
                    categories={categories}
                    incomeSources={incomeSources}
                    onCategorize={bulkCategorize}
                    onSetIncomeSource={bulkSetIncomeSource}
                    onExclude={bulkExclude}
                    onInclude={bulkInclude}
                    onDelete={bulkDelete}
                    selectAll={{
                      all: rows.every((row) => selected.has(row.id)),
                      onSelect: toggleAll,
                    }}
                    onClear={clearSelection}
                  />
                </div>
              ) : (
                <TransactionColumns
                  allSelected={allVisibleSelected}
                  toggleAll={toggleAll}
                  webSortKey={webSortKey}
                  webSortDir={webSortDir}
                  webTxnType={webTxnType}
                  categoryFiltered={
                    webTxnType === "income" ? incomeSourceId !== "all" : txnCategory !== "all"
                  }
                  sortBy={sortBy}
                />
              )}
            </div>

            <DesktopTransactionList
              rows={rows}
              pending={pending}
              byDate={webSortKey === "date"}
              ascending={webSortDir === "asc"}
              resetKey={JSON.stringify([
                webTxnType,
                txnQuickType,
                txnOrigin,
                webDateFrom,
                webDateTo,
                txnAmountMin,
                txnAmountMax,
                txnCategory,
                incomeSourceId,
                txnCategoryIds,
                txnQuery,
                webSortKey,
                webSortDir,
                monthKey,
              ])}
              selected={selected}
              toggleOne={toggleOne}
              toggleDay={toggleMany}
              searchingAllDates={searchingAllDates}
            />

            {totals}
          </div>
        )}
      </section>
    </div>
  );
}
