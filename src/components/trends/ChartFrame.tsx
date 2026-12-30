"use client";

import type { ReactNode } from "react";
import type { MoneyAxisTick } from "@/lib/chart-axis";
import { CHART_GRID } from "./trends-ui";

/** Money axis and gridlines shared by the daily line and the monthly bars, so
 * switching period never shifts the plot. */
export function ChartFrame({
  ticks,
  maxCents,
  minCents = 0,
  children,
  labels,
}: {
  ticks: MoneyAxisTick[];
  maxCents: number;
  /** Below zero when the chart also hangs downwards. */
  minCents?: number;
  children: ReactNode;
  labels: ReactNode;
}) {
  const top = (value: number) => `${((maxCents - value) / (maxCents - minCents)) * 100}%`;
  return (
    <div className="soft-chart mt-4 grid grid-cols-[42px_minmax(0,1fr)] gap-x-2 lg:gap-x-3">
      <div
        className="relative h-[var(--plot-height,140px)] lg:h-[var(--plot-height,200px)]"
        aria-hidden="true"
      >
        {ticks.map((tick) => (
          <span
            key={tick.value}
            className="absolute right-0 -translate-y-1/2 text-meta font-medium tabular-nums text-muted"
            style={{ top: top(tick.value) }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="relative h-[var(--plot-height,140px)] min-w-0 lg:h-[var(--plot-height,200px)]">
        {ticks.map((tick) => (
          <span
            key={tick.value}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 border-t"
            style={{ top: top(tick.value), borderColor: CHART_GRID }}
          />
        ))}
        {children}
      </div>
      <div
        className="relative col-start-2 mt-2 h-4 text-meta font-medium text-muted"
        aria-hidden="true"
      >
        {labels}
      </div>
    </div>
  );
}
