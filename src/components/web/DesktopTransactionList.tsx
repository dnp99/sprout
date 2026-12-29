"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { LedgerDayHeading } from "@/components/shared/LedgerDayHeading";
import { GroupPurchaseRow } from "@/components/shared/GroupPurchaseRow";
import { PendingRow } from "@/components/shared/PendingRow";
import { useFormatters } from "@/i18n/useFormatters";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { activityDayRow, isGroupItem, type ActivityRow } from "@/lib/bank-sync/activity";
import type { BankGroupItem, BankPendingItem } from "@/lib/bank-sync/dto";
import { UPCOMING, type DayHeading } from "@/lib/transactions/day-groups";
import type { Transaction } from "@/lib/types";
import { windowLines } from "@/lib/virtual-window";
import { DesktopTransactionRow, TRANSACTION_ROW_HEIGHT } from "./DesktopTransactionRow";

const VIEWPORT_H = 560;
const OVERSCAN = 6 * TRANSACTION_ROW_HEIGHT;
const VIRTUALIZE_THRESHOLD = 100;
/** Matches `.desktop-transactions .record-day-heading`; windowing relies on it. */
const DAY_HEADING_HEIGHT = 36;

type Line =
  | { heading: DayHeading }
  | { pending: BankPendingItem }
  | { group: BankGroupItem; index: number }
  | { txn: Transaction; index: number };

/** The scrolling body of Personal's desktop table: records under day headings in
 * date order. Long lists render only the lines near the viewport. */
export function DesktopTransactionList({
  rows,
  pending,
  byDate,
  ascending,
  resetKey,
  selecting = false,
  selected,
  toggleOne,
  toggleDay,
  searchingAllDates,
  startOpen,
  openId,
}: {
  /** Accounts also lists what the person's groups hold. */
  rows: ActivityRow[];
  /** Purchases still pending at the bank, first under Upcoming. */
  pending: BankPendingItem[];
  byDate: boolean;
  ascending: boolean;
  /** Changes with the filters and sort, returning the list to its top. */
  resetKey: string;
  /** Rows and days show checkboxes. The other selection props go with it. */
  selecting?: boolean;
  selected?: Set<string>;
  toggleOne?: (id: string) => void;
  toggleDay?: (ids: string[]) => void;
  /** The rows span years, so a date on one gives its year. */
  searchingAllDates: boolean;
  /** Begin with Upcoming expanded. */
  startOpen?: boolean;
  /** The record in the panel beside the list, kept in view while stepping through. */
  openId?: string | null;
}) {
  const fmt = useFormatters();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  // Imperative, so a shorter list never strands you midway; the resulting
  // scroll event updates scrollTop.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetKey]);
  const dayRows = useMemo(() => rows.map(activityDayRow), [rows]);
  const days = useLedgerDays(dayRows, dayRows, {
    pending: pending.length,
    byDate,
    startOpen,
    isSelected: (id) => !!selected?.has(id),
    selection: selecting && toggleDay ? { onToggle: toggleDay } : undefined,
  });

  const underHeading = (heading: DayHeading): Line[] => [
    { heading },
    ...(heading.day === UPCOMING && days?.upcomingOpen
      ? pending.map((item) => ({ pending: item }))
      : []),
  ];
  const recordLines: Line[] = rows.flatMap((row, index) => {
    const heading = days?.headings.get(row.id);
    const hidden = !!days && !days.upcomingOpen && dayRows[index].date > days.today;
    const line = isGroupItem(row) ? { group: row, index } : { txn: row, index };
    return [...(heading ? underHeading(heading) : []), ...(hidden ? [] : [line])];
  });
  const pendingLines = days?.pendingOnly ? underHeading(days.pendingOnly) : [];
  const lines: Line[] = ascending
    ? [...recordLines, ...pendingLines]
    : [...pendingLines, ...recordLines];
  const virtualize = lines.length > VIRTUALIZE_THRESHOLD;
  const heights = lines.map((line) =>
    "heading" in line ? DAY_HEADING_HEIGHT : TRANSACTION_ROW_HEIGHT,
  );
  // From the known heights, because a long list has not drawn a row far from the viewport.
  const openLine = openId ? lines.findIndex((line) => "txn" in line && line.txn.id === openId) : -1;
  const openTop = heights.slice(0, Math.max(0, openLine)).reduce((sum, height) => sum + height, 0);
  useEffect(() => {
    const list = scrollRef.current;
    if (!list || openLine < 0) return;
    // A day heading's worth of room above, so the row never touches the edge.
    if (openTop < list.scrollTop) list.scrollTop = openTop - DAY_HEADING_HEIGHT;
    else if (openTop + TRANSACTION_ROW_HEIGHT > list.scrollTop + list.clientHeight)
      list.scrollTop = openTop + TRANSACTION_ROW_HEIGHT - list.clientHeight;
    // Only stepping moves the list, never a reader scrolling away from the open record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);
  const view = windowLines(heights, scrollTop, VIEWPORT_H, OVERSCAN);
  /** Under a day heading the date is already said; Upcoming gathers several days. */
  const underDay = (index: number) => !!days && dayRows[index].date <= days.today;
  const dateOf = ({ txn, index }: { txn: Transaction; index: number }) => {
    if (underDay(index)) return undefined;
    return searchingAllDates ? fmt.txnSearchDate(txn.occurredAt) : fmt.txnDate(txn.occurredAt);
  };
  const renderLine = (line: Line) =>
    "heading" in line ? (
      <LedgerDayHeading key={line.heading.day} heading={line.heading} days={days!} />
    ) : "pending" in line ? (
      <PendingRow key={line.pending.id} item={line.pending} desktop selecting={selecting} />
    ) : "group" in line ? (
      <GroupPurchaseRow
        key={line.group.id}
        item={line.group}
        desktop
        showDate={!underDay(line.index)}
      />
    ) : (
      <DesktopTransactionRow
        key={line.txn.id}
        txn={line.txn}
        stripeIndex={line.index}
        isSelected={!!selected?.has(line.txn.id)}
        selectionMode={selecting}
        date={dateOf(line)}
        toggleOne={toggleOne}
        open={line.txn.id === openId}
      />
    );
  return (
    <div
      ref={scrollRef}
      onScroll={virtualize ? (event) => setScrollTop(event.currentTarget.scrollTop) : undefined}
      className="record-list slim-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]"
    >
      {virtualize ? (
        // Full-height spacer preserves the scrollbar; the window is offset in.
        <div style={{ height: view.total, position: "relative" }}>
          <div className="record-list" style={{ transform: `translateY(${view.offset}px)` }}>
            {lines.slice(view.start, view.end).map(renderLine)}
          </div>
        </div>
      ) : (
        lines.map(renderLine)
      )}
    </div>
  );
}
