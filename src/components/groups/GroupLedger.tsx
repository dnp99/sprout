"use client";
import { IconNames } from "@/components/shared/IconNames";
import { hiddenSelectionCount } from "@/lib/transactions/selection";
import { useEffect, useRef, useState, type ComponentProps } from "react";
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
import { useRecordPanelRoom } from "@/hooks/useRecordPanel";
import { useTransactionPanels } from "@/hooks/useTransactionPanels";
import { useStore } from "@/state/store";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { TransactionTools } from "@/components/shared/TransactionTools";
import { MobileRecordList } from "@/components/mobile/MobileRecordList";
import { MobileSelectionBar } from "@/components/shared/MobileSelectionBar";
import { DesktopSelectionToolbar } from "@/components/shared/DesktopSelectionToolbar";
import {
  EditMultipleButton,
  TransactionPanelButtons,
} from "@/components/web/TransactionPanelButtons";
import { TransactionTotals } from "@/components/web/TransactionTotals";
import { MAX_GROUP_BULK } from "@/lib/groups/bulk-validation";
import { ledgerFilterParams, searchLedger, withGroupCategoryIds } from "@/lib/groups/search";
import type { GroupLedgerFilters } from "@/lib/groups/search";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { GroupCategorizeButton } from "./GroupCategorizeButton";
import { GroupSearch } from "./GroupSearch";
import { GroupTypeFilters } from "./GroupTransactionFilters";
import { GroupTransactionRow, GroupTransactionDetail } from "./GroupTransactionRows";
import {
  GroupCategoryRail,
  groupDateScope,
  GroupTransactionSummary,
} from "./GroupTransactionPanels";
import { GroupRecordPanel } from "./GroupRecordPanel";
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
  busy: saving = false,
  openId,
  onOpen,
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
  run: ComponentProps<typeof GroupRecordPanel>["run"];
  /** A save is in flight. */
  busy?: boolean;
  /** The record being read: beside the list where it fits, else in a dialog. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  onAdd?: () => void;
}) {
  const g = useTranslations("groups"),
    t = useTranslations("txns"),
    nav = useTranslations("nav"),
    fmt = useFormatters();
  const desktop = useDesktop(),
    editedHighlight = useStore((s) => s.editedHighlight);
  const panelRoom = useRecordPanelRoom();
  const panels = useTransactionPanels({
    open: panelRoom && !!openId,
    close: () => onOpen(null),
  });
  const summaryOpen = desktop && panels.open.includes("summary");
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [selecting, setSelecting] = useState(false),
    [bulkBusy, setBulkBusy] = useState(false);
  const [now, setNow] = useState(0);
  // Preserve the old month-remount reset for reviewed entries, while the rail
  // remains mounted so disclosure and tree scrolling survive month navigation.
  const [selectionMonth, setSelectionMonth] = useState(month);
  if (selectionMonth !== month) {
    setSelectionMonth(month);
    setSelection({});
    setSelecting(false);
  }
  const selected = Object.entries(selection).map(([id, version]) => ({ id, version }));
  const source = data.reportEntries ?? data.entries;
  const labels = {
    categories: data.categories,
    members: data.members,
    incomeSources: data.incomeSources,
  };
  const search = (by: GroupLedgerFilters) => {
    const found = searchLedger(source, month, by, labels);
    return selectedDate ? found.filter((entry) => entry.occurredOn === selectedDate) : found;
  };
  const matches = search(filters);
  // Desktop turns pages. Phones scroll one list that fills in as it goes, like Personal's.
  const displayed =
    !selectedDate && !data.reportEntries
      ? data.entries
      : selectedDate || !desktop
        ? matches
        : matches.slice(page * 50, (page + 1) * 50);
  const count = data.reportEntries || selectedDate ? matches.length : data.totalEntries;
  const hiddenCount = hiddenSelectionCount(
    Object.keys(selection),
    matches.map((entry) => entry.id),
  );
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
  const dayRows = matches.map(groupDayRow);
  const busy = bulkBusy || loading;
  const days = useLedgerDays(displayed.map(groupDayRow), dayRows, {
    byDate: (filters.sort ?? "date") === "date",
    selecting: selecting && !desktop,
    isSelected: (id) => id in selection,
    selection: selecting ? { onToggle: toggleDay, disabled: busy, wide: !desktop } : undefined,
  });
  const filterProps = { data, filters, disabled: bulkBusy, onChange: changeFilters };
  const detail = source.find((entry) => entry.id === openId);
  const selectAll = {
    all: atLimit || (displayed.length > 0 && displayed.every((entry) => entry.id in selection)),
    onSelect: () => chooseRows(displayed),
  };
  const bulk = selected.length > 0 && (
    <GroupBulkActions
      selectAll={desktop ? selectAll : undefined}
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
  /** Stepping past this page's records turns to the page that lists the next one. */
  const openRecord = (id: string | null) => {
    onOpen(id);
    const index = id && !selectedDate ? matches.findIndex((entry) => entry.id === id) : -1;
    if (index >= 0 && Math.floor(index / 50) !== page) setPage(Math.floor(index / 50));
  };
  useEffect(() => {
    if (panelRoom && openId)
      listRef.current?.querySelector("[data-open]")?.scrollIntoView?.({ block: "nearest" });
  }, [panelRoom, openId, page]);
  const monthlyCount = searchLedger(source, month, { scope: "month" }).length;
  // Clearing filters can't bring back rows a month never had.
  const emptyMonth = monthlyCount === 0 && (filters.scope ?? "month") === "month";
  const paginate = desktop && !selectedDate && (
    <TransactionPagination
      page={page}
      count={count}
      disabled={busy}
      onChange={(next) => {
        setPage(next);
        if (listRef.current) listRef.current.scrollTop = 0;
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

  // What both panels offer categories from, so choosing one never hides the others.
  const anyCategory =
    desktop && panels.open.length ? search(withGroupCategoryIds(filters, [])) : [];

  const renderEntry = (entry: GroupEntry) => (
    <LedgerDayItem key={entry.id} id={entry.id} date={entry.occurredOn} days={days}>
      {(showDate) => (
        <GroupTransactionRow
          entry={entry}
          data={data}
          desktop={desktop}
          showDate={showDate}
          selected={entry.id in selection}
          selecting={selecting}
          selectionDisabled={selected.length >= MAX_GROUP_BULK && !(entry.id in selection)}
          disabled={busy}
          categoryDisabled={writesPaused}
          refresh={refresh}
          onToggle={() => toggle(entry)}
          open={panelRoom && entry.id === openId}
          onOpen={() => onOpen(entry.id)}
          onEdit={() => onEdit(entry)}
          onRefund={() => onRefund(entry)}
          onDelete={() => void deleteEntry(entry)}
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
  );

  return (
    <div className="group-transactions desktop-transactions min-h-0 min-w-0 lg:flex lg:h-full lg:flex-1 lg:gap-[14px]">
      {desktop && <TransactionPanelButtons panels={panels} income={filters.kind === "income"} />}
      {desktop && panels.open.includes("categories") && (
        <GroupCategoryRail
          data={data}
          filters={filters}
          rows={anyCategory}
          onChange={changeFilters}
          onClose={() => panels.toggle("categories")}
        />
      )}
      <section className="flex min-h-0 min-w-0 flex-col gap-3 lg:flex-1">
        {desktop ? (
          <GroupSearch
            {...filterProps}
            month={month}
            desktopToolbar={{
              types: <GroupTypeFilters {...filterProps} />,
              tools: (
                <>
                  {categorize}
                  <EditMultipleButton
                    on={selecting}
                    disabled={busy || (!selecting && !displayed.length)}
                    onClick={() => {
                      clear();
                      setSelecting(!selecting);
                    }}
                  />
                </>
              ),
              end: <TransactionTools groupId={data.group.id} disabled={busy} />,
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
            <GroupSearch {...filterProps} month={month} />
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
        {!desktop && <IconNames />}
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
            {desktop && selecting && (
              <div className="cozy-transaction-head flex shrink-0 flex-col justify-center border-b border-edge bg-card">
                {bulk || (
                  <div className="px-3">
                    <DesktopSelectionToolbar
                      count={0}
                      disabled={busy}
                      selectAll={selectAll}
                      onClear={clear}
                    />
                  </div>
                )}
              </div>
            )}
            <div
              className={`group-record-viewport relative min-h-0 ${desktop ? "flex flex-1 flex-col overflow-hidden" : loading && !displayed.length ? "min-h-24" : ""}`}
            >
              <div
                className={`${desktop ? "record-list slim-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain" : displayed.length ? "" : "record-list record-list-connected"}`}
                ref={listRef}
                inert={loading || undefined}
                aria-busy={loading}
              >
                {desktop
                  ? displayed.map(renderEntry)
                  : displayed.length > 0 && (
                      <MobileRecordList
                        scope={`${data.group.id}:${month}:${selectedDate ?? ""}:${ledgerFilterParams(filters)}`}
                        items={displayed}
                        renderItem={renderEntry}
                      />
                    )}
                {!displayed.length && !loading && (
                  <div className="p-6 text-center text-body text-muted">
                    <p>
                      {emptyMonth
                        ? t("emptyMonth", { month: fmt.monthKey(month) })
                        : t("noMatchTitle")}
                    </p>
                    {!emptyMonth && (
                      <button
                        type="button"
                        className="mt-2 min-h-11 px-3 text-primary underline"
                        onClick={() =>
                          changeFilters({
                            // Phones list the type among the filters being cleared.
                            kind:
                              desktop && (filters.kind === "expense" || filters.kind === "income")
                                ? filters.kind
                                : "all",
                            query: filters.query,
                            scope: "month",
                          })
                        }
                      >
                        {t("clearFilters")}
                      </button>
                    )}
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
          </div>
          {desktop && !summaryOpen && (
            <TransactionTotals
              rows={dayRows}
              dateScope={groupDateScope(filters, selectedDate)}
              month={month}
              monthlyCount={monthlyCount}
              pagination={count > 50 ? paginate : undefined}
            />
          )}
          {summaryOpen && paginate && count > 50 && (
            <div className="cozy-transaction-total flex shrink-0 justify-end border-t border-edge px-3">
              <div className="desktop-transaction-pagination">{paginate}</div>
            </div>
          )}
        </div>
      </section>
      {summaryOpen && (
        <GroupTransactionSummary
          data={data}
          filters={filters}
          rows={matches}
          categoryRows={anyCategory}
          selectedDate={selectedDate}
          month={month}
          monthlyCount={monthlyCount}
          onChange={changeFilters}
          onClose={() => panels.toggle("summary")}
        />
      )}
      {confirmation}
      {panelRoom && (
        <GroupRecordPanel
          data={data}
          entries={source}
          ids={matches.map((entry) => entry.id)}
          openId={openId}
          onOpen={openRecord}
          run={run}
          busy={saving || writesPaused}
          onRefund={onRefund}
          onDelete={(entry) => void deleteEntry(entry)}
        />
      )}
      {detail && !panelRoom && (
        <GroupTransactionDetail
          entry={detail}
          data={data}
          onClose={() => onOpen(null)}
          onEdit={() => {
            onOpen(null);
            onEdit(detail);
          }}
          onRefund={() => {
            onOpen(null);
            onRefund(detail);
          }}
          onDelete={() => void deleteEntry(detail)}
        />
      )}
    </div>
  );
}
