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
        {columns.map(({ key, name, tip, topPct, mark }, index) => (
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
            {hovered === key && (
              <span
                className="pointer-events-none absolute inset-x-0"
                style={{ bottom: `${Math.min(topPct, 78)}%` }}
              >
                <ChartTooltip
                  label={tip}
                  align={index < 2 ? "start" : index > columns.length - 3 ? "end" : "center"}
                />
              </span>
            )}
          </button>
        ))}
      </div>
      {children}
    </ChartFrame>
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
