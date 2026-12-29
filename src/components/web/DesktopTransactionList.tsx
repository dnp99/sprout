"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { LedgerDayHeading } from "@/components/shared/LedgerDayHeading";
import { PendingRow } from "@/components/shared/PendingRow";
import { useFormatters } from "@/i18n/useFormatters";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import type { BankPendingItem } from "@/lib/bank-sync/dto";
import { personalDayRow, UPCOMING, type DayHeading } from "@/lib/transactions/day-groups";
import type { Transaction } from "@/lib/types";
import { windowLines } from "@/lib/virtual-window";
import { DesktopTransactionRow, TRANSACTION_ROW_HEIGHT } from "./DesktopTransactionRow";

const VIEWPORT_H = 560;
const OVERSCAN = 6 * TRANSACTION_ROW_HEIGHT;
const VIRTUALIZE_THRESHOLD = 100;
/** Matches `.desktop-transactions .record-day-heading`; windowing relies on it. */
const DAY_HEADING_HEIGHT = 36;

type Line =
  { heading: DayHeading } | { pending: BankPendingItem } | { txn: Transaction; index: number };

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
}: {
  rows: Transaction[];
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
}) {
  const fmt = useFormatters();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  // Imperative, so a shorter list never strands you midway; the resulting
  // scroll event updates scrollTop.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetKey]);
  const dayRows = useMemo(() => rows.map(personalDayRow), [rows]);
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
  const recordLines: Line[] = rows.flatMap((txn, index) => {
    const heading = days?.headings.get(txn.id);
    const hidden = !!days && !days.upcomingOpen && dayRows[index].date > days.today;
    return [...(heading ? underHeading(heading) : []), ...(hidden ? [] : [{ txn, index }])];
  });
  const pendingLines = days?.pendingOnly ? underHeading(days.pendingOnly) : [];
  const lines = ascending ? [...recordLines, ...pendingLines] : [...pendingLines, ...recordLines];
  const virtualize = lines.length > VIRTUALIZE_THRESHOLD;
  const view = windowLines(
    lines.map((line) => ("heading" in line ? DAY_HEADING_HEIGHT : TRANSACTION_ROW_HEIGHT)),
    scrollTop,
    VIEWPORT_H,
    OVERSCAN,
  );
  /** Under a day heading the date is already said; Upcoming gathers several days. */
  const dateOf = ({ txn, index }: { txn: Transaction; index: number }) => {
    if (days && dayRows[index].date <= days.today) return undefined;
    return searchingAllDates ? fmt.txnSearchDate(txn.occurredAt) : fmt.txnDate(txn.occurredAt);
  };
  const renderLine = (line: Line) =>
    "heading" in line ? (
      <LedgerDayHeading key={line.heading.day} heading={line.heading} days={days!} />
    ) : "pending" in line ? (
      <PendingRow key={line.pending.id} item={line.pending} desktop selecting={selecting} />
    ) : (
      <DesktopTransactionRow
        key={line.txn.id}
        txn={line.txn}
        stripeIndex={line.index}
        isSelected={!!selected?.has(line.txn.id)}
        selectionMode={selecting}
        date={dateOf(line)}
        toggleOne={toggleOne}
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
