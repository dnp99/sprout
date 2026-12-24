"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { LedgerDayHeading } from "@/components/shared/LedgerDayHeading";
import { useLedgerDays } from "@/hooks/useLedgerDays";
import { personalDayRow, type DayHeading } from "@/lib/transactions/day-groups";
import type { Transaction } from "@/lib/types";
import { windowLines } from "@/lib/virtual-window";
import { DesktopTransactionRow, TRANSACTION_ROW_HEIGHT } from "./DesktopTransactionRow";

const VIEWPORT_H = 560;
const OVERSCAN = 6 * TRANSACTION_ROW_HEIGHT;
const VIRTUALIZE_THRESHOLD = 100;
/** Matches `.desktop-transactions .record-day-heading`; windowing relies on it. */
const DAY_HEADING_HEIGHT = 36;

type Line = { heading: DayHeading } | { txn: Transaction; index: number };

/** The scrolling body of Personal's desktop table: records under day headings in
 * date order. Long lists render only the lines near the viewport. */
export function DesktopTransactionList({
  rows,
  byDate,
  resetKey,
  selected,
  toggleOne,
  toggleDay,
  searchingAllDates,
}: {
  rows: Transaction[];
  byDate: boolean;
  /** Changes with the filters and sort, returning the list to its top. */
  resetKey: string;
  selected: Set<string>;
  toggleOne: (id: string) => void;
  toggleDay: (ids: string[]) => void;
  searchingAllDates: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  // Imperative, so a shorter list never strands you midway; the resulting
  // scroll event updates scrollTop.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetKey]);
  const dayRows = useMemo(() => rows.map(personalDayRow), [rows]);
  const days = useLedgerDays(dayRows, dayRows, {
    byDate,
    isSelected: (id) => selected.has(id),
    selection: { onToggle: toggleDay },
  });

  const lines: Line[] = rows.flatMap((txn, index) => {
    const heading = days?.headings.get(txn.id);
    const hidden = !!days && !days.upcomingOpen && dayRows[index].date > days.today;
    return [...(heading ? [{ heading }] : []), ...(hidden ? [] : [{ txn, index }])];
  });
  const virtualize = lines.length > VIRTUALIZE_THRESHOLD;
  const view = windowLines(
    lines.map((line) => ("heading" in line ? DAY_HEADING_HEIGHT : TRANSACTION_ROW_HEIGHT)),
    scrollTop,
    VIEWPORT_H,
    OVERSCAN,
  );
  const renderLine = (line: Line) =>
    "heading" in line ? (
      <LedgerDayHeading key={line.heading.day} heading={line.heading} days={days!} />
    ) : (
      <DesktopTransactionRow
        key={line.txn.id}
        txn={line.txn}
        stripeIndex={line.index}
        isSelected={selected.has(line.txn.id)}
        selectionMode={selected.size > 0}
        searchingAllDates={searchingAllDates}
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
