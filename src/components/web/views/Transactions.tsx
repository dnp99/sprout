"use client";
import { Pill } from "@/components/ui/Pill";
import { categoryLabel } from "@/lib/categories/labels";
import { BusinessActivitySummary } from "@/components/shared/BusinessActivity";
import { useBusinessLedger } from "@/hooks/useBusinessLedger";
import { hiddenSelectionCount, toggleSelection } from "@/lib/transactions/selection";
import { useScopedSelection } from "@/hooks/useScopedSelection";
import { useOriginMatch } from "@/hooks/useOriginMatch";
import { useBankPending } from "@/hooks/useBankPending";
import { useBankStatus } from "@/hooks/useBankSync";
import { useRecordPanelRoom } from "@/hooks/useRecordPanel";
import { useTransactionPanels } from "@/hooks/useTransactionPanels";
import { RowAccounts } from "@/components/shared/row-account";
import { DesktopSelectionToolbar } from "@/components/shared/DesktopSelectionToolbar";
import { accountNames, listAccounts } from "@/lib/bank-sync/account-list";
import { personalDayRow } from "@/lib/transactions/day-groups";

import { EditTransactionPanel } from "../EditTransactionPanel";
import { DesktopTransactionList } from "@/components/web/DesktopTransactionList";
import {
  EditMultipleButton,
  TransactionPanelButtons,
} from "@/components/web/TransactionPanelButtons";
import { TransactionSummary } from "@/components/web/TransactionSummary";
import { TransactionTotals } from "@/components/web/TransactionTotals";

import { TransactionTypeIcon } from "@/components/ui/TransactionTypeIcon";

import { EntitySymbol } from "@/components/ui/EntitySymbol";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { NAV_ICON } from "@/components/shared/nav-icons";
import { DesktopEmpty } from "@/components/web/DesktopEmpty";
import { CategorizeBacklogButton } from "@/components/shared/CategorizeBacklogButton";
import { ReimbursementInfo } from "@/components/shared/ReimbursementInfo";
import { TransactionFilterRail } from "@/components/web/TransactionFilterRail";
import { useFormatters } from "@/i18n/useFormatters";
import { personalAdvancedReset } from "@/state/transaction-filters";
import { TransactionFilters, amountBoundToCents } from "@/components/web/TransactionFilters";
import { useBulkMove } from "@/components/groups/useBulkMove";
import { DesktopBulkActions } from "@/components/web/DesktopBulkActions";
import {
  TXN_TYPE_CHIPS,
  filterTransactions,
  sortTransactions,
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
  const [editing, setEditing] = useState(false);
  const editId = useStore((s) => s.webEditTxnId);
  // Personal's record opens beside the list where it fits, else in WebApp's dialog.
  const openId = useRecordPanelRoom() ? editId : null;
  const panels = useTransactionPanels({
    open: !!openId,
    close: () => set({ webEditTxnId: null }),
  });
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
  const bankStatus = useBankStatus();
  const pending = useBankPending({ allTypes: webTxnType === "all", month: transactionMonthKey });
  // Pending purchases show only under Upcoming, which only date order has.
  const nothing = rows.length === 0 && (pending.length === 0 || webSortKey !== "date");
  const monthlyCount = sourceRows.filter((row) => row.occurredAt.slice(0, 7) === monthKey).length;
  // Clearing filters can't bring back rows a month never had.
  const emptyMonth = !!transactionMonthKey && monthlyCount === 0;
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

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleMany = (ids: string[]) => setSelected((prev) => toggleSelection(prev, ids));
  const selectAll = {
    all: rows.length > 0 && rows.every((row) => selected.has(row.id)),
    onSelect: () => toggleMany(rows.map((row) => row.id)),
  };
  const clearSelection = () => setSelected(new Set());

  const selectedTransactions = transactions.filter((transaction) => selected.has(transaction.id));
  const bulkMove = useBulkMove(selectedTransactions, clearSelection);

  const t = useTranslations("txns");
  const fmt = useFormatters();
  const searchingAllDates = !transactionMonthKey && !dateFrom && !dateTo;
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const rowById = new Map(scopeRows.map((row) => [row.id, row]));
  const selectedCategories = txnCategoryIds.length
    ? txnCategoryIds
    : txnCategory === "all"
      ? []
      : [txnCategory];
  const chooseCategories = (ids: string[]) =>
    set({ txnCategory: ids.length === 1 ? ids[0] : "all", txnCategoryIds: ids });
  // Rows from a bank that is no longer connected still know their account's name.
  const accounts = new Map([
    ...sourceRows.flatMap(({ bankAccount }) =>
      bankAccount ? [[bankAccount.id, bankAccount.name] as const] : [],
    ),
    ...accountNames(listAccounts(bankStatus)),
  ]);
  const summaryOpen = panels.open.includes("summary");
  // The Summary panel and the bar that stands in for it describe the same records.
  const totals = {
    rows: filtered.map(personalDayRow),
    dateScope: searchingAllDates
      ? ("all" as const)
      : transactionMonthKey
        ? ("month" as const)
        : ("range" as const),
    month: monthKey,
    monthlyCount,
    excludedCount: excludedFromTotalCount,
    reimbursementCount: reimbursementsInTotalCount,
  };
  return (
    <div className="desktop-transactions mt-[18px] flex min-h-0 flex-1 gap-[14px]">
      <TransactionPanelButtons panels={panels} income={webTxnType === "income"} />
      {!panels.open.includes("categories") ? null : webTxnType === "income" ? (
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
          onClose={() => panels.toggle("categories")}
          closeLabel={t("collapseIncomeSources")}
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
                <EntitySymbol emoji={category.emoji} />
              </span>
            ),
          }))}
          onSelectionChange={chooseCategories}
          selectedIds={txnCategoryIds}
          activeId={txnCategory}
          totalCount={scopeRows.length}
          counts={categoryCounts}
          onSelect={(id) => chooseCategories(id === "all" ? [] : [id])}
          onClose={() => panels.toggle("categories")}
          closeLabel={t("collapseCategories")}
        />
      )}

      <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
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
                {businessId === "all" && <CategorizeBacklogButton />}
                <EditMultipleButton
                  on={editing}
                  disabled={!editing && !rows.length}
                  onClick={() => {
                    clearSelection();
                    setEditing(!editing);
                  }}
                />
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
                icon={NAV_ICON.transactions}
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
            ) : emptyMonth ? (
              <DesktopEmpty
                icon={NAV_ICON.transactions}
                title={t("emptyMonth", { month: fmt.monthKey(monthKey) })}
              />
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
          </div>
        ) : (
          <div className="cozy-transaction-table flex min-h-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card">
            {editing && (
              <div className="cozy-transaction-head relative z-20 flex shrink-0 items-center border-b border-edge bg-card px-3">
                {selectedTransactions.length > 0 ? (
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
                    onMove={bulkMove.open}
                    selectAll={selectAll}
                    onClear={clearSelection}
                  />
                ) : (
                  <DesktopSelectionToolbar
                    count={0}
                    selectAll={selectAll}
                    onClear={clearSelection}
                  />
                )}
              </div>
            )}

            <RowAccounts value={accounts}>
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
                selecting={editing}
                selected={selected}
                toggleOne={toggleOne}
                toggleDay={toggleMany}
                searchingAllDates={searchingAllDates}
                openId={openId}
              />
            </RowAccounts>
            {!summaryOpen && <TransactionTotals {...totals} />}
          </div>
        )}
      </section>
      {bulkMove.dialog}
      {openId && <EditTransactionPanel ids={rows.map((row) => row.id)} />}
      {summaryOpen && (
        <TransactionSummary
          {...totals}
          categoryRows={scopeRows.map(personalDayRow)}
          categoryOf={(id) => rowById.get(id)?.categoryId || null}
          describe={(id) => {
            const category = categoryById.get(id);
            return (
              category && {
                label: categoryLabel(categories, category),
                icon: <EntitySymbol emoji={category.emoji} size={16} />,
              }
            );
          }}
          selectedIds={selectedCategories}
          onSelect={(id) => chooseCategories(selectedCategories.includes(id) ? [] : [id])}
          onClose={() => panels.toggle("summary")}
        />
      )}
    </div>
  );
}
