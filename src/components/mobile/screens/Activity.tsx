"use client";
import { BankReview } from "@/components/shared/bank-review/BankReview";
import { BankSignInAlert } from "@/components/shared/BankSignInAlert";
import { GroupShareNotices } from "@/components/shared/GroupShareNotices";
import {
  MobileTransactionTotals,
  MobileTransactionCount,
} from "@/components/shared/MobileTransactionSummary";
import { hiddenSelectionCount, toggleSelection } from "@/lib/transactions/selection";
import { MobileSelectionBar } from "@/components/shared/MobileSelectionBar";
import { categoryLabel } from "@/lib/categories/labels";
import { BusinessActivitySummary } from "@/components/shared/BusinessActivity";
import { useBusinessLedger } from "@/hooks/useBusinessLedger";
import { useScopedSelection } from "@/hooks/useScopedSelection";
import { resolveViewMonth } from "@/lib/trends";
import { personalAdvancedReset } from "@/state/transaction-filters";
import { PersonalCategoryFilter } from "../PersonalCategoryFilter";
import { IconAction } from "@/components/ui/IconAction";
import { filterScopedTransactions, ledgerMonthScope } from "@/lib/transactions/scoped-filter";
import { requiresDeleteConfirmation } from "@/lib/deletion";

import { TransactionFilters, amountBoundToCents } from "@/components/web/TransactionFilters";

import { Select } from "@/components/ui/Select";

import { ArrowLeftRight, CircleMinus, Trash2 } from "lucide-react";
import { Fragment, useState, useMemo } from "react";
import type { Transaction } from "@/lib/types";
import { personalLedgerViewIdentity } from "@/lib/pwa/ledger-view";
import { LedgerDayHeading, LedgerDayItem } from "@/components/shared/LedgerDayHeading";
import { PendingRow } from "@/components/shared/PendingRow";
import { useBankPending } from "@/hooks/useBankPending";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { dayRowTotals, personalDayRow } from "@/lib/transactions/day-groups";
import { MobileRecordList } from "../MobileRecordList";
import { CategorizeBacklogButton } from "@/components/shared/CategorizeBacklogButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { useMoveToGroup } from "@/hooks/useMoveToGroup";
import { TransactionRowActions } from "@/components/web/TransactionRowActions";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { TransactionCard } from "@/components/ui/rows";
import { formatMoney } from "@/lib/format";
import { TXN_SORTS, type TxnSort, sortTransactions } from "@/lib/search";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

/** Stands in the list for Upcoming when only pending purchases are under it. */
const PENDING_ONLY = "pending";

export function Activity() {
  const t = useTranslations("txns");
  const moveToGroup = useMoveToGroup();
  const { showToast } = useToast();
  const {
    transactions,
    categories,
    incomeSources,
    txnQuickType,
    mobileTxnScope,
    txnCategory,
    set,
    openTransaction,
    bulkCategorize,
    bulkDelete,
    bulkSetIncomeSource,
    bulkExclude,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      categories: s.categories,
      incomeSources: s.incomeSources,
      txnQuickType: s.txnQuickType,
      mobileTxnScope: s.mobileTxnScope,
      txnCategory: s.txnCategory,
      set: s.set,
      openTransaction: s.openTransaction,
      bulkCategorize: s.bulkCategorize,
      bulkDelete: s.bulkDelete,
      bulkSetIncomeSource: s.bulkSetIncomeSource,
      bulkExclude: s.bulkExclude,
    })),
  );

  // Rows arrive after the shell; until then zero totals and "no matches" are untrue.
  const loading = useStore((s) => s.transactionsLoading) && !transactions.length;
  const sourceRows = useBusinessLedger();
  const businessId = useStore((s) => s.txnBusinessId);
  const period = useStore((s) => s.txnBusinessPeriod);
  const month = useStore((s) => s.viewMonthKey);
  const [incomeSourceFilter, setIncomeSourceFilter] = useState("all");
  const [sort, setSort] = useState<TxnSort>("newest");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useScopedSelection(businessId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState("");
  const [applyingCategory, setApplyingCategory] = useState(false);
  const [bulkIncomeSourceId, setBulkIncomeSourceId] = useState("");
  const [applyingSource, setApplyingSource] = useState(false);
  const [excluding, setExcluding] = useState(false);

  const search = useStore(
    useShallow((s) => ({
      query: s.txnQuery,
      allDates: s.mobileTxnAllDates,
      from: s.webDateFrom,
      to: s.webDateTo,
      categoryIds: s.txnCategoryIds,
      min: s.txnAmountMin,
      max: s.txnAmountMax,
    })),
  );
  const scopeRows = useMemo(
    () =>
      filterScopedTransactions(sourceRows, mobileTxnScope, {
        businessId,
        monthKey: ledgerMonthScope(
          resolveViewMonth(month, transactions),
          businessId,
          period,
          search.allDates || !!search.from || !!search.to,
        ),
        type: txnQuickType,
        query: search.query,
        dateFrom: search.from || undefined,
        dateTo: search.to || undefined,
        amountMin: amountBoundToCents(search.min),
        amountMax: amountBoundToCents(search.max),
      }),
    [sourceRows, mobileTxnScope, businessId, month, transactions, period, txnQuickType, search],
  );
  const filtered = useMemo(
    () =>
      filterScopedTransactions(scopeRows, "all", {
        categoryId: txnCategory === "all" ? null : txnCategory,
        categoryIds: search.categoryIds.length ? search.categoryIds : undefined,
        incomeSourceId:
          mobileTxnScope === "income" && incomeSourceFilter !== "all"
            ? incomeSourceFilter
            : undefined,
      }),
    [scopeRows, txnCategory, search.categoryIds, mobileTxnScope, incomeSourceFilter],
  );
  const sortMeta = TXN_SORTS.find((s) => s.value === sort) ?? TXN_SORTS[0];
  const rows = useMemo(
    () => sortTransactions(filtered, sortMeta.key, sortMeta.dir),
    [filtered, sortMeta],
  );
  const dayRows = useMemo(() => rows.map(personalDayRow), [rows]);
  const selectedMonth = resolveViewMonth(month, transactions);
  const pending = useBankPending({
    mobile: true,
    allTypes: mobileTxnScope === "all",
    month: search.allDates ? undefined : selectedMonth,
  });
  const days = useLedgerDays(dayRows, dayRows, {
    // Nothing there to select.
    pending: selectMode ? 0 : pending.length,
    byDate: sortMeta.key === "date",
    selecting: selectMode,
    isSelected: (id) => selected.has(id),
    selection: selectMode
      ? {
          onToggle: (ids) => setSelected((previous) => toggleSelection(previous, ids)),
          wide: true,
          round: true,
        }
      : undefined,
  });
  const viewIdentity = useStore(personalLedgerViewIdentity);
  const listScope = JSON.stringify([viewIdentity, sort, incomeSourceFilter]);
  const pendingRows =
    !selectMode && pending.map((item) => <PendingRow key={item.id} item={item} />);
  const items: (Transaction | typeof PENDING_ONLY)[] = days?.pendingOnly
    ? sortMeta.dir === "asc"
      ? [...rows, PENDING_ONLY]
      : [PENDING_ONLY, ...rows]
    : rows;
  const monthlyCount = sourceRows.filter(
    (row) => row.occurredAt.slice(0, 7) === selectedMonth,
  ).length;
  const selectedIncomeCount = sourceRows.filter(
    (transaction) => selected.has(transaction.id) && transaction.isIncome,
  ).length;
  const selectedExpenseIds = sourceRows
    .filter((transaction) => selected.has(transaction.id) && !transaction.isIncome)
    .map((transaction) => transaction.id);
  const selectedExpenseCount = selectedExpenseIds.length;

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const exitSelect = () => {
    setSelectMode(false);
    setSelected(new Set());
    setConfirmDelete(false);
  };
  async function deleteSelected() {
    const ids = [...selected];
    exitSelect();
    try {
      const count = await bulkDelete(ids);
      showToast(t("bulkDeleted", { count }));
    } catch {
      showToast(t("bulkUpdateFailed"), "error");
      // The rows are back, so give the selection back for another try.
      setSelected(new Set(ids));
      setSelectMode(true);
    }
  }
  async function applyIncomeSource() {
    setApplyingSource(true);
    try {
      const count = await bulkSetIncomeSource([...selected], bulkIncomeSourceId || null);
      exitSelect();
      setBulkIncomeSourceId("");
      const source = bulkIncomeSourceId
        ? (incomeSources.find((item) => item.id === bulkIncomeSourceId)?.name ??
          t("unassignedIncome"))
        : t("unassignedIncome");
      showToast(t("bulkSourceChanged", { count, source }));
    } catch {
      showToast(t("bulkUpdateFailed"), "error");
    } finally {
      setApplyingSource(false);
    }
  }

  async function applyCategory() {
    if (!bulkCategoryId) return;
    setApplyingCategory(true);
    try {
      const count = await bulkCategorize(selectedExpenseIds, bulkCategoryId);
      exitSelect();
      const category =
        categories.find((item) => item.id === bulkCategoryId)?.name ?? t("uncategorized");
      setBulkCategoryId("");
      showToast(t("bulkCategoryChanged", { count, category }));
    } catch {
      showToast(t("bulkUpdateFailed"), "error");
    } finally {
      setApplyingCategory(false);
    }
  }

  async function excludeSelected() {
    setExcluding(true);
    try {
      const count = await bulkExclude([...selected]);
      exitSelect();
      showToast(t("bulkExcluded", { count }));
    } catch {
      showToast(t("bulkUpdateFailed"), "error");
    } finally {
      setExcluding(false);
    }
  }

  return (
    <div data-workspace="transactions" className="flex min-h-full flex-col px-4 pb-28 pt-1.5">
      <BankSignInAlert className="mb-2" mobile />
      <BankReview className="mb-2" mobile />
      <GroupShareNotices className="mb-2" mobile />
      <div className="mobile-ledger-filters">
        <TransactionFilters
          mobile
          incomeSourceFilter={incomeSourceFilter}
          onIncomeSourceChange={setIncomeSourceFilter}
          sort={sort}
          onSort={setSort}
        />
      </div>
      {mobileTxnScope === "income" && (
        <div className="mb-2 min-w-0">
          <PersonalCategoryFilter
            rows={scopeRows}
            income={mobileTxnScope === "income"}
            sourceId={incomeSourceFilter}
            onSource={setIncomeSourceFilter}
          />
        </div>
      )}
      {businessId === "all" && txnQuickType === "uncategorized" && (
        <CategorizeBacklogButton className="mt-3" />
      )}

      <div className="mobile-transaction-summary" hidden={loading}>
        <BusinessActivitySummary rows={filtered} />
      </div>
      {!loading && (
        <MobileSelectionBar
          summary={
            <>
              {businessId === "all" && <MobileTransactionTotals {...dayRowTotals(dayRows)} />}
              <MobileTransactionCount count={rows.length} total={monthlyCount} />
            </>
          }
          actions={
            selected.size > 0 ? (
              <div className="space-y-2">
                {selectedExpenseCount > 0 && (
                  <div className="mt-2 border-t border-edge pt-3">
                    <div className="mb-2 text-[11px] font-semibold text-muted">
                      {t("expenseSelectedN", { count: selectedExpenseCount })}
                    </div>
                    <div className="flex gap-2">
                      <Select
                        value={bulkCategoryId}
                        onChange={(event) => setBulkCategoryId(event.target.value)}
                        aria-label={t("applyCategory")}
                        className="h-11 min-w-0 flex-1 rounded-[8px] border border-edge bg-card px-3 text-[12px] font-medium text-ink outline-none"
                      >
                        <option value="" disabled>
                          {t("selectCategory")}
                        </option>
                        {categories.map((category) => (
                          <option data-icon={category.emoji} key={category.id} value={category.id}>
                            {categoryLabel(categories, category)}
                          </option>
                        ))}
                      </Select>
                      <button
                        type="button"
                        onClick={() => void applyCategory()}
                        disabled={applyingCategory || !bulkCategoryId}
                        className="h-11 rounded-[8px] bg-primary px-4 text-[12px] font-semibold text-onprimary disabled:opacity-50"
                      >
                        {applyingCategory ? t("applying") : t("apply")}
                      </button>
                    </div>
                  </div>
                )}

                {selectedIncomeCount > 0 && (
                  <div className="mt-2 border-t border-edge pt-3">
                    <div className="mb-2 text-[11px] font-semibold text-muted">
                      {t("incomeSelectedN", { count: selectedIncomeCount })}
                    </div>
                    <div className="flex gap-2">
                      <Select
                        value={bulkIncomeSourceId}
                        onChange={(event) => setBulkIncomeSourceId(event.target.value)}
                        aria-label={t("setIncomeSource")}
                        className="h-11 min-w-0 flex-1 rounded-[8px] border border-edge bg-card px-3 text-[12px] font-medium text-ink outline-none"
                      >
                        <option value="">{t("unassignedIncome")}</option>
                        {incomeSources.map((source) => (
                          <option data-icon={source.emoji} key={source.id} value={source.id}>
                            {source.name}
                          </option>
                        ))}
                      </Select>
                      <button
                        type="button"
                        onClick={() => void applyIncomeSource()}
                        disabled={applyingSource || selected.size === 0}
                        className="h-11 rounded-[8px] bg-primary px-4 text-[12px] font-semibold text-onprimary disabled:opacity-50"
                      >
                        {applyingSource ? t("applying") : t("apply")}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-edge pt-3">
                  <button
                    type="button"
                    onClick={() => void excludeSelected()}
                    disabled={excluding || selected.size === 0}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-[8px] border border-edge bg-card px-3 text-[12px] font-semibold text-muted disabled:opacity-40"
                  >
                    <CircleMinus size={14} strokeWidth={2.2} />
                    {excluding ? t("excluding") : t("exclude")}
                  </button>
                  <IconAction
                    action="delete"
                    className="rounded-[8px] border border-edge bg-card text-primary hover:bg-track"
                    label={t("delete")}
                    type="button"
                    onClick={() => {
                      if (requiresDeleteConfirmation(selected.size)) setConfirmDelete(true);
                      else if (selected.size) void deleteSelected();
                    }}
                    disabled={selected.size === 0}
                  />
                </div>
                {confirmDelete && (
                  <ConfirmDialog
                    title={t("deleteN", { count: selected.size })}
                    message={t("bulkDeleteConfirm")}
                    confirmLabel={t("delete")}
                    cancelLabel={t("cancel")}
                    onCancel={() => setConfirmDelete(false)}
                    onConfirm={() => void deleteSelected()}
                  />
                )}
              </div>
            ) : null
          }
          count={rows.length}
          selectedCount={selected.size}
          hiddenCount={hiddenSelectionCount(
            selected,
            rows.map((row) => row.id),
          )}
          active={selectMode}
          onStart={() => setSelectMode(true)}
          onDone={exitSelect}
          allSelected={rows.every((row) => selected.has(row.id))}
          onSelectNone={() => setSelected(new Set())}
          onSelectAll={() =>
            setSelected((previous) => new Set([...previous, ...rows.map((row) => row.id)]))
          }
        />
      )}

      {loading ? (
        <SkeletonRows rows={6} className="mt-2" />
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-track">
            <ArrowLeftRight size={26} strokeWidth={1.8} className="text-muted" />
          </span>
          <div className="mt-4 text-[15px] font-semibold text-ink">{t("noMatchTitle")}</div>
          <div className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
            {t("noMatchBody")}
          </div>
          <button
            type="button"
            className="mt-3 min-h-11 px-3 text-primary underline"
            onClick={() => {
              setIncomeSourceFilter("all");
              setSort("newest");
              set({ ...personalAdvancedReset(true), mobileTxnScope: "all" });
            }}
          >
            {t("clearFilters")}
          </button>
        </div>
      ) : (
        <MobileRecordList
          key={listScope}
          scope={listScope}
          items={items}
          renderItem={(txn) =>
            txn === PENDING_ONLY ? (
              <Fragment key={txn}>
                <LedgerDayHeading heading={days!.pendingOnly!} days={days!} />
                {days!.upcomingOpen && pendingRows}
              </Fragment>
            ) : (
              <LedgerDayItem
                key={txn.id}
                id={txn.id}
                date={txn.occurredAt.slice(0, 10)}
                days={days}
                pending={pendingRows}
              >
                {(showDate) => (
                  <TransactionCard
                    txn={txn}
                    showDate={showDate}
                    actions={
                      <TransactionRowActions
                        txn={txn}
                        excluded={!!txn.excludeFromBudget}
                        onEdit={() => openTransaction(txn.id)}
                        onMove={moveToGroup(txn)}
                        onExclude={async () => {
                          await bulkExclude([txn.id]);
                        }}
                        onDelete={async () => {
                          await bulkDelete([txn.id]);
                        }}
                      />
                    }
                    selectable={selectMode}
                    selected={selected.has(txn.id)}
                    onToggle={() => toggleOne(txn.id)}
                    onClick={() => openTransaction(txn.id)}
                  />
                )}
              </LedgerDayItem>
            )
          }
        />
      )}
    </div>
  );
}
