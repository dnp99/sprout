"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { MoneyAxisTick } from "@/lib/chart-axis";
import { showsPhoneMonthLabel } from "@/lib/chart-labels";
import { ChartFrame } from "./ChartFrame";
import { CHART_GRID, trendsFocus } from "./trends-ui";

export interface MonthColumn {
  key: string;
  /** The whole column in words, for its accessible name. */
  name: string;
  /** Beside the month in its details, when one amount sums it up. */
  total?: string;
  /** What the month is made of, in the chart's own colours. */
  parts?: MonthPart[];
  mark: ReactNode;
}

export interface MonthPart {
  key: string;
  label: string;
  amount: string;
  ink: string;
}

/** The month pointed at, spelled out. It stands beside the bar, on the side with
 * more room, so it never covers what it describes. */
function MonthDetails({
  id,
  column: { key, total, parts = [] },
  atPct,
}: {
  id: string;
  column: MonthColumn;
  /** Centre of the bar along the plot, 0–100. */
  atPct: number;
}) {
  const fmt = useFormatters();
  // Half the widest bar, and a gap.
  const clear = "34px";
  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none absolute top-0 z-20 w-max min-w-[150px] max-w-[240px] rounded-lg border bg-card px-2.5 py-2 text-meta text-ink shadow-lg"
      style={{
        borderColor: CHART_GRID,
        ...(atPct > 50
          ? { right: `calc(${100 - atPct}% + ${clear})` }
          : { left: `calc(${atPct}% + ${clear})` }),
      }}
    >
      <p className="flex justify-between gap-4 font-semibold">
        <span>{fmt.monthKey(key)}</span>
        {total && <span className="tabular-nums">{total}</span>}
      </p>
      {parts.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {parts.map((part) => (
            <li key={part.key} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: part.ink }}
                aria-hidden="true"
              />
              <span className="min-w-0 truncate text-muted">{part.label}</span>
              <span className="ml-auto pl-3 tabular-nums">{part.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One column per month. Each whole column opens its month, so a small month is
 * as easy to tap as a large one. */
export function MonthChart({
  columns,
  axis,
  label,
  onOpenMonth,
  children,
}: {
  columns: MonthColumn[];
  axis: { ticks: MoneyAxisTick[]; maxCents: number; minCents?: number };
  label: string;
  onOpenMonth: (month: string) => void;
  /** Drawn over the columns, such as a line across the months. */
  children?: ReactNode;
}) {
  const fmt = useFormatters();
  const detailsId = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  const active = columns.findIndex(({ key }) => key === hovered);
  return (
    <ChartFrame
      {...axis}
      labels={columns.map(({ key }, index) => (
        <span
          key={key}
          className={`absolute -translate-x-1/2 whitespace-nowrap ${showsPhoneMonthLabel(index, columns.length) ? "" : "max-lg:invisible"}`}
          style={{ left: `${((index + 0.5) / columns.length) * 100}%` }}
        >
          {fmt.shortMonthKey(key)}
        </span>
      ))}
    >
      <div role="group" aria-label={label} className="absolute inset-0 flex">
        {columns.map(({ key, name, mark }) => (
          <button
            key={key}
            type="button"
            aria-label={name}
            aria-describedby={key === hovered ? detailsId : undefined}
            onClick={() => onOpenMonth(key)}
            onMouseEnter={() => setHovered(key)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(key)}
            onBlur={() => setHovered(null)}
            className={`relative h-full min-w-0 flex-1 rounded-[6px] ${trendsFocus}`}
          >
            {/* The other months step back, so nothing is drawn over the one in question. */}
            <span
              className={`absolute inset-0 transition-opacity duration-150 motion-reduce:transition-none ${active >= 0 && key !== hovered ? "opacity-30" : ""}`}
              data-month-mark
            >
              {mark}
            </span>
          </button>
        ))}
      </div>
      {children}
      {active >= 0 && (
        <MonthDetails
          id={detailsId}
          column={columns[active]}
          atPct={((active + 0.5) / columns.length) * 100}
        />
      )}
    </ChartFrame>
  );
}

/** One month in coloured layers, the largest at the bottom. `shares` add up to 1. */
export function LayeredMonthBar({
  heightPct,
  shares,
  inks,
}: {
  heightPct: number;
  shares: number[];
  inks: string[];
}) {
  return (
    <span
      className="absolute bottom-0 left-1/2 flex w-[72%] max-w-12 -translate-x-1/2 flex-col-reverse overflow-hidden rounded-t-[4px]"
      style={{ height: `${heightPct}%`, minHeight: heightPct > 0 ? 3 : 0 }}
      data-month-layers
    >
      {shares.map((share, index) =>
        share > 0 ? (
          <span key={index} style={{ height: `${share * 100}%`, background: inks[index] }} />
        ) : null,
      )}
    </span>
  );
}

/** A bar standing on, or hanging from, a line at `fromPct` of the plot's height. */
export function MonthBar({
  heightPct,
  fromPct = 0,
  down = false,
  background,
}: {
  heightPct: number;
  fromPct?: number;
  down?: boolean;
  background: string;
}) {
  return (
    <span
      className={`absolute left-1/2 block w-[72%] max-w-12 -translate-x-1/2 ${down ? "rounded-b-[4px]" : "rounded-t-[4px]"}`}
      style={{
        [down ? "top" : "bottom"]: `${down ? 100 - fromPct : fromPct}%`,
        height: `${heightPct}%`,
        // A month with any money always leaves a visible mark.
        minHeight: heightPct > 0 ? 3 : 0,
        background,
      }}
    />
  );
}
