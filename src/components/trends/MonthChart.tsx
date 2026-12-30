"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { useFormatters } from "@/i18n/useFormatters";
import type { MoneyAxisTick } from "@/lib/chart-axis";
import { showsPhoneMonthLabel } from "@/lib/chart-labels";
import { ChartFrame } from "./ChartFrame";
import { trendsFocus } from "./trends-ui";

export interface MonthColumn {
  key: string;
  /** The whole column in words: its accessible name and, on hover, its tooltip. */
  name: string;
  tip: string;
  /** Top of the column's mark from the bottom of the plot, 0–100. */
  topPct: number;
  mark: ReactNode;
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
            onClick={() => onOpenMonth(key)}
            onMouseEnter={() => setHovered(key)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(key)}
            onBlur={() => setHovered(null)}
            className={`relative h-full min-w-0 flex-1 rounded-[6px] hover:bg-track ${trendsFocus}`}
          >
            {mark}
          </button>
        ))}
      </div>
      {children}
      {active >= 0 && (
        <span
          className="pointer-events-none absolute inset-x-0"
          style={{ bottom: `${Math.min(columns[active].topPct, 78)}%` }}
        >
          <ChartTooltip
            label={columns[active].tip}
            atPct={((active + 0.5) / columns.length) * 100}
          />
        </span>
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
