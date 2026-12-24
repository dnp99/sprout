"use client";
import { hiddenSelectionCount } from "@/lib/transactions/selection";
import { useEffect, useRef, useState } from "react";
import { LedgerDayItem } from "@/components/shared/LedgerDayHeading";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { groupDayRow } from "@/lib/groups/day-row";
import { dayRowTotals } from "@/lib/transactions/day-groups";
import { TransactionPagination } from "@/components/shared/TransactionPagination";
import {
  MobileTransactionTotals,
  MobileTransactionCount,
} from "@/components/shared/MobileTransactionSummary";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { useDesktop } from "@/hooks/useDesktop";
import { useCategoryRail } from "@/hooks/useCategoryRail";
import { useMobileNavHeight } from "@/hooks/useMobileNavHeight";
import { useStore } from "@/state/store";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { TransactionTools } from "@/components/shared/TransactionTools";
import { MobileSelectionBar } from "@/components/shared/MobileSelectionBar";
import { TransactionFilterRail } from "@/components/web/TransactionFilterRail";
import { TransactionTotals } from "@/components/web/TransactionTotals";
import { MAX_GROUP_BULK } from "@/lib/groups/bulk-validation";
import {
  searchLedger,
  groupCategoryIds,
  groupEntryClassificationId,
  withGroupCategoryIds,
} from "@/lib/groups/search";
import type { GroupLedgerFilters } from "@/lib/groups/search";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { orderGroupCategories, groupCategoryLabel } from "@/lib/groups/category-tree";
import { GroupCategorizeButton } from "./GroupCategorizeButton";
import { GroupSearch } from "./GroupSearch";
import { GroupTypeFilters } from "./GroupTransactionFilters";
import {
  GroupTransactionColumns,
  GroupTransactionRow,
  GroupTransactionDetail,
} from "./GroupTransactionRows";
import { GroupBulkActions } from "./GroupBulkActions";
import { buttonClass, primaryClass } from "./ui";
import { useDeleteEntry } from "./useDeleteEntry";
/** Personal's table/card hierarchy with Group accounting and versioned selection. */
export function GroupTransactions({
  data,
  page,
  setPage,
  selectedDate,
  onClearDate,
  filters,
  onFiltersChange,
  loading,
  month,
  refresh,
  writesPaused = false,
  onBusyChange,
  onEdit,
  onRefund,
  run,
  onAdd,
}: {
  data: GroupSnapshot;
  page: number;
  setPage: (page: number) => void;
  selectedDate?: string;
  onClearDate?: () => void;
  filters: GroupLedgerFilters;
  onFiltersChange: (filters: GroupLedgerFilters) => void;
  loading: boolean;
  month: string;
  refresh: (background?: boolean) => Promise<void>;
  /** A delete is settling, so bulk writes would carry an outdated revision. */
  writesPaused?: boolean;
  onBusyChange: (busy: boolean) => void;
  onEdit: (entry: GroupEntry) => void;
  onRefund: (entry: GroupEntry) => void;
  run: Parameters<typeof useDeleteEntry>[0];
  onAdd?: () => void;
}) {
  const g = useTranslations("groups"),
    t = useTranslations("txns"),
    nav = useTranslations("nav"),
    fmt = useFormatters();
  const paginationRef = useMobileNavHeight("--mobile-pagination-height");
  const desktop = useDesktop(),
    editedHighlight = useStore((s) => s.editedHighlight);
  const { collapsed, toggleCollapsed } = useCategoryRail();
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [selecting, setSelecting] = useState(false),
    [bulkBusy, setBulkBusy] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null),
    [now, setNow] = useState(0);
  // Preserve the old month-remount reset for reviewed entries, while the rail
  // remains mounted so disclosure and tree scrolling survive month navigation.
  const [selectionMonth, setSelectionMonth] = useState(month);
  if (selectionMonth !== month) {
    setSelectionMonth(month);
    setSelection({});
    setSelecting(false);
    setDetailId(null);
  }
  const selected = Object.entries(selection).map(([id, version]) => ({ id, version }));
  const source = data.reportEntries ?? data.entries;
  const labels = {
    categories: data.categories,
    members: data.members,
    incomeSources: data.incomeSources,
  };
  const income = filters.kind === "income";
  const searched = searchLedger(source, month, filters, labels);
  const matches = selectedDate
    ? searched.filter((entry) => entry.occurredOn === selectedDate)
    : searched;
  const displayed = selectedDate
    ? matches
    : data.reportEntries
      ? matches.slice(page * 50, (page + 1) * 50)
      : data.entries;
  const count = data.reportEntries || selectedDate ? matches.length : data.totalEntries;
  const hiddenCount = hiddenSelectionCount(
    Object.keys(selection),
    matches.map((entry) => entry.id),
  );
  const allPageSelected = displayed.length > 0 && displayed.every((entry) => entry.id in selection);
  const clear = () => setSelection({});
  const changeFilters = (next: GroupLedgerFilters) => {
    // Search/filter changes narrow results without discarding reviewed selections.
    onFiltersChange(next);
  };
  const chooseRows = (rows: GroupEntry[]) =>
    setSelection((current) => {
      const next = { ...current };
      for (const entry of rows)
        if (!(entry.id in next) && Object.keys(next).length < MAX_GROUP_BULK)
          next[entry.id] = entry.version;
      return next;
    });
  const { deleteEntry, confirmation } = useDeleteEntry(run);
  const remove = async (entry: GroupEntry) => {
    if (!(await deleteEntry(entry))) return;
    // A deleted record left in the selection would make the next batch fail.
    setSelection(({ [entry.id]: _deleted, ...rest }) => rest);
  };
  const toggle = (entry: GroupEntry) => {
    if (loading || bulkBusy) return;
    setSelection((current) => {
      const next = { ...current };
      if (entry.id in next) delete next[entry.id];
      else if (Object.keys(next).length < MAX_GROUP_BULK) next[entry.id] = entry.version;
      return next;
    });
  };
  const atLimit = selected.length >= MAX_GROUP_BULK;
  const togglePage = () => {
    if (allPageSelected)
      setSelection((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([id]) => !displayed.some((entry) => entry.id === id)),
        ),
      );
    else chooseRows(displayed);
  };
  /** At the selection limit a partly selected day can only be cleared. */
  const toggleDay = (ids: string[]) => {
    if (loading || bulkBusy) return;
    if (atLimit || ids.every((id) => id in selection))
      setSelection((current) =>
        Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))),
      );
    else chooseRows(matches.filter((entry) => ids.includes(entry.id)));
  };
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, []);
  const selectedCategories = groupCategoryIds(filters);
  const scopeRows = searchLedger(source, month, withGroupCategoryIds(filters, []), labels);
  const counts = new Map<string, number>();
  for (const entry of scopeRows) {
    const id = groupEntryClassificationId(entry) ?? (income ? "uncategorized" : null);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const totalCents = matches.reduce((sum, entry) => sum + entry.amountCents, 0);
  const dayRows = matches.map(groupDayRow);
  const busy = bulkBusy || loading;
  const days = useLedgerDays(displayed.map(groupDayRow), dayRows, {
    byDate: (filters.sort ?? "date") === "date",
    selecting,
    isSelected: (id) => id in selection,
    selection:
      desktop || selecting ? { onToggle: toggleDay, disabled: busy, wide: !desktop } : undefined,
  });
  const filterProps = { data, filters, disabled: bulkBusy, onChange: changeFilters };
  const detail = source.find((entry) => entry.id === detailId);
  const bulk = selected.length > 0 && (
    <GroupBulkActions
      selectAll={
        desktop
          ? {
              all: atLimit || displayed.every((entry) => entry.id in selection),
              onSelect: () => chooseRows(displayed),
            }
          : undefined
      }
      onSelectMatches={desktop ? () => chooseRows(matches) : undefined}
      data={data}
      selection={selected}
      hiddenCount={hiddenCount}
      paused={writesPaused}
      refresh={refresh}
      onClear={clear}
      onBusyChange={(value) => {
        setBulkBusy(value);
        onBusyChange(value);
      }}
    />
  );
  const listRef = useRef<HTMLDivElement>(null);
  const monthlyCount = searchLedger(source, month, { scope: "month" }).length;
  const paginate = !selectedDate && (
    <TransactionPagination
      page={page}
      count={count}
      showLabels={!desktop}
      disabled={busy}
      onChange={(next) => {
        setPage(next);
        const list = listRef.current;
        if (list) {
          if (desktop) list.scrollTop = 0;
          else {
            // Body and nested Group scrolling both honour scrollIntoView;
            // measured header clearance keeps the first record visible.
            const header = list.closest(".group-page-content")?.querySelector("header");
            list.style.scrollMarginTop = `${(header?.getBoundingClientRect().height ?? 0) + 8}px`;
            list.scrollIntoView?.({ block: "start", behavior: "auto" });
          }
        }
      }}
    />
  );
  const categorize = (
    <GroupCategorizeButton
      data={data}
      refresh={refresh}
      disabled={busy || writesPaused}
      onBusyChange={(value) => {
        setBulkBusy(value);
        onBusyChange(value);
      }}
    />
  );

  return (
    <div
      className={`group-transactions desktop-transactions min-h-0 min-w-0 lg:grid lg:h-full lg:flex-1 lg:gap-[14px] ${collapsed ? "lg:grid-cols-[44px_minmax(0,1fr)]" : "lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)]"}`}
    >
      {desktop && (
        <TransactionFilterRail
          mobile={!desktop}
          title={t(income ? "incomeSourcesLabel" : "categoriesLabel")}
          description={t(income ? "chooseIncomeSource" : "chooseCategory")}
          allLabel={t(income ? "allIncomeSources" : "allCategories")}
          items={
            income
              ? [
                  ...(data.incomeSources ?? []).map((row) => ({ id: row.id, label: row.name })),
                  { id: "uncategorized", label: t("unassignedIncome") },
                ].map((row) => ({ ...row, icon: <EntitySymbol emoji="💰" size={16} /> }))
              : orderGroupCategories(data.categories)
                  .filter(
                    (row) =>
                      !row.archived ||
                      counts.has(row.id) ||
                      selectedCategories.includes(row.id) ||
                      data.categories.some(
                        (child) =>
                          child.parentId === row.id &&
                          (counts.has(child.id) || selectedCategories.includes(child.id)),
                      ),
                  )
                  .map((row) => ({
                    id: row.id,
                    label: row.name,
                    accessibleLabel: groupCategoryLabel(data.categories, row.id),
                    parentId: row.parentId,
                    icon: <EntitySymbol emoji={row.emoji} color={row.color} size={16} />,
                  }))
          }
          selectedIds={selectedCategories}
          onSelectionChange={(ids) => changeFilters(withGroupCategoryIds(filters, ids))}
          activeId={filters.category ?? "all"}
          totalCount={scopeRows.length}
          counts={counts}
          onSelect={(category) =>
            changeFilters({ ...filters, category: category === "all" ? undefined : category })
          }
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          collapseLabel={t(income ? "collapseIncomeSources" : "collapseCategories")}
          expandLabel={t(income ? "expandIncomeSources" : "expandCategories")}
        />
      )}
      <section className="flex min-h-0 min-w-0 flex-col gap-3 lg:h-full">
        {desktop ? (
          <GroupSearch
            {...filterProps}
            month={month}
            desktopToolbar={{
              types: <GroupTypeFilters {...filterProps} mobile={false} />,
              tools: (
                <>
                  <TransactionTools groupId={data.group.id} disabled={busy} />
                  {categorize}
                </>
              ),
              primary: (
                <button
                  type="button"
                  className={`record-create-action ${primaryClass} gap-2`}
                  disabled={busy || !!data.group.archivedAt || !onAdd}
                  onClick={onAdd}
                >
                  <Plus size={16} />
                  {nav("addTransaction")}
                </button>
              ),
            }}
          />
        ) : (
          <>
            <GroupSearch
              {...filterProps}
              month={month}
              lead={<GroupTypeFilters {...filterProps} mobile />}
            />
            <div className="desktop-ledger-toolbar flex flex-wrap items-start justify-between gap-2">
              <div className="desktop-transaction-tools flex flex-wrap items-center gap-2">
                {categorize}
              </div>
            </div>
          </>
        )}
        {selectedDate && (
          <button type="button" className={`${buttonClass} self-start`} onClick={onClearDate}>
            {selectedDate} · {g("showFullMonth")}
          </button>
        )}
        {!desktop && (
          <MobileSelectionBar
            summary={
              <>
                <MobileTransactionTotals {...dayRowTotals(dayRows)} />
                <MobileTransactionCount count={count} total={monthlyCount} />
              </>
            }
            actions={bulk}
            count={count}
            selectedCount={selected.length}
            hiddenCount={hiddenCount}
            active={selecting}
            disabled={busy}
            onStart={() => setSelecting(true)}
            onDone={() => {
              clear();
              setSelecting(false);
            }}
            allSelected={atLimit || matches.every((entry) => entry.id in selection)}
            onSelectAll={() => chooseRows(matches)}
            onSelectNone={clear}
          />
        )}
        <div
          className={
            desktop
              ? "cozy-transaction-table flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-[14px] border border-edge bg-card"
              : "min-w-0"
          }
        >
          <div
            className={
              desktop ? "group-table-scroll flex min-h-0 flex-1 flex-col overflow-x-auto" : ""
            }
          >
            {desktop && (
              <div className="cozy-transaction-head shrink-0 border-b border-edge bg-card">
                {selected.length ? (
                  bulk
                ) : (
                  <GroupTransactionColumns
                    allSelected={allPageSelected}
                    toggleAll={togglePage}
                    filters={filters}
                    disabled={busy}
                    onSort={(sort) =>
                      changeFilters({
                        ...filters,
                        sort,
                        direction:
                          filters.sort === sort && filters.direction === "asc" ? "desc" : "asc",
                      })
                    }
                  />
                )}
              </div>
            )}
            <div
              className={`group-record-viewport relative min-h-0 ${desktop ? "flex flex-1 flex-col overflow-hidden" : loading && !displayed.length ? "min-h-24" : ""}`}
            >
              <div
                className={`record-list ${desktop ? "slim-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain" : "record-list-connected flex flex-col"}`}
                ref={listRef}
                inert={loading || undefined}
                aria-busy={loading}
              >
                {displayed.map((entry) => (
                  <LedgerDayItem key={entry.id} id={entry.id} date={entry.occurredOn} days={days}>
                    {(showDate) => (
                      <GroupTransactionRow
                        entry={entry}
                        data={data}
                        desktop={desktop}
                        showDate={showDate}
                        selected={entry.id in selection}
                        selecting={selecting}
                        selectionDisabled={
                          selected.length >= MAX_GROUP_BULK && !(entry.id in selection)
                        }
                        disabled={busy}
                        onToggle={() => toggle(entry)}
                        onOpen={() => setDetailId(entry.id)}
                        onEdit={() => onEdit(entry)}
                        onRefund={() => onRefund(entry)}
                        onDelete={() => void remove(entry)}
                        recentlyEdited={
                          !!editedHighlight &&
                          entry.version > 0 &&
                          !!entry.updatedAt &&
                          now >= Date.parse(entry.updatedAt) &&
                          now - Date.parse(entry.updatedAt) < 3 * 24 * 60 * 60 * 1000
                        }
                      />
                    )}
                  </LedgerDayItem>
                ))}
                {!displayed.length && !loading && (
                  <div className="p-6 text-center text-body text-muted">
                    <p>{t("noMatchTitle")}</p>
                    <button
                      type="button"
                      className="mt-2 min-h-11 px-3 text-primary underline"
                      onClick={() =>
                        changeFilters({
                          kind:
                            filters.kind === "expense" || filters.kind === "income"
                              ? filters.kind
                              : "all",
                          query: filters.query,
                          scope: "month",
                        })
                      }
                    >
                      {t("clearFilters")}
                    </button>
                  </div>
                )}
              </div>
              {loading && (
                <div
                  className="record-loading-veil absolute inset-0 z-30 flex items-start justify-center pt-6 lg:items-center lg:pt-0"
                  data-record-loading
                >
                  <span className="flex h-14 w-14 items-center justify-center text-primary">
                    <LoadingIndicator size={28} label={g("loading")} />
                  </span>
                </div>
              )}
            </div>
            {!desktop && !selectedDate && count > 50 && (
              <div ref={paginationRef} className="mobile-transaction-pagination">
                {paginate}
              </div>
            )}
          </div>
          {desktop && (
            <TransactionTotals
              count={count}
              dateScope={
                selectedDate || filters.dateFrom || filters.dateTo
                  ? "range"
                  : filters.scope === "all"
                    ? "all"
                    : "month"
              }
              month={month}
              monthlyCount={monthlyCount}
              pagination={count > 50 ? paginate : undefined}
              excludedCount={0}
              reimbursementCount={0}
              totalCents={totalCents}
            />
          )}
        </div>
      </section>
      {confirmation}
      {detail && (
        <GroupTransactionDetail
          entry={detail}
          data={data}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            onEdit(detail);
          }}
          onRefund={() => {
            setDetailId(null);
            onRefund(detail);
          }}
          onDelete={() => void remove(detail)}
        />
      )}
    </div>
  );
}
