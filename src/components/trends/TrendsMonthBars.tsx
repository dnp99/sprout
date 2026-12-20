"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChartTooltip } from "@/components/ui/ChartTooltip";
import { useFormatters } from "@/i18n/useFormatters";
import { buildMoneyAxis } from "@/lib/chart-axis";
import { showsPhoneMonthLabel } from "@/lib/chart-labels";
import type { TrendsMonthPoint } from "@/lib/trends-page";
import { ChartFrame } from "./ChartFrame";
import { CHART_INK, MIN_AXIS_CENTS, trendsFocus } from "./trends-ui";

/** One bar per month. Each whole column opens its month, so a small month is
 * as easy to tap as a large one. */
export function TrendsMonthBars({
  points,
  onOpenMonth,
}: {
  points: TrendsMonthPoint[];
  onOpenMonth: (month: string) => void;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const [hovered, setHovered] = useState<string | null>(null);
  const axis = buildMoneyAxis(
    Math.max(MIN_AXIS_CENTS, ...points.map((point) => point.cents)),
    2,
    fmt.locale,
  );
  return (
    <ChartFrame
      ticks={axis.ticks}
      maxCents={axis.maxCents}
      labels={points.map((point, index) => (
        <span
          key={point.key}
          className={`absolute -translate-x-1/2 whitespace-nowrap ${showsPhoneMonthLabel(index, points.length) ? "" : "max-lg:invisible"}`}
          style={{ left: `${((index + 0.5) / points.length) * 100}%` }}
        >
          {fmt.shortMonthKey(point.key)}
        </span>
      ))}
    >
      <div role="group" aria-label={t("chartByMonth")} className="absolute inset-0 flex items-end">
        {points.map((point, index) => {
          const height = `${(Math.max(0, point.cents) / axis.maxCents) * 100}%`;
          return (
            <button
              key={point.key}
              type="button"
              aria-label={t("openMonth", {
                month: fmt.monthKey(point.key),
                amount: fmt.money(point.cents),
              })}
              onClick={() => onOpenMonth(point.key)}
              onMouseEnter={() => setHovered(point.key)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(point.key)}
              onBlur={() => setHovered(null)}
              className={`relative flex h-full min-w-0 flex-1 items-end justify-center rounded-[6px] hover:bg-track ${trendsFocus}`}
            >
              <span
                className="block w-[72%] max-w-12 rounded-t-[4px]"
                // A month with any spending always leaves a visible mark.
                style={{ height, minHeight: point.cents > 0 ? 3 : 0, background: CHART_INK }}
              />
              {hovered === point.key && (
                <span
                  className="pointer-events-none absolute inset-x-0"
                  style={{ bottom: `min(${height}, 78%)` }}
                >
                  <ChartTooltip
                    label={`${fmt.monthKey(point.key)} · ${fmt.money(point.cents)}`}
                    align={index < 2 ? "start" : index > points.length - 3 ? "end" : "center"}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </ChartFrame>
  );
}
