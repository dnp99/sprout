"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildMoneyAxis } from "@/lib/chart-axis";
import type { TrendsDayPoint } from "@/lib/trends-page";
import { ChartDetails } from "./ChartDetails";
import { ChartFrame } from "./ChartFrame";
import { CHART_INK, MIN_AXIS_CENTS } from "./trends-ui";
import { useChartPick } from "./useChartPick";

/** This month's running total against the comparison's. The day pointed at has its amounts
 * beside it, and in the legend, where a finger on the plot never hides them. One keyboard
 * stop covers the whole month instead of thirty-one separate buttons. */
export function TrendsLineChart({
  points,
  showCompare,
  currentLabel,
  compareLabel,
  dayLabel,
}: {
  points: TrendsDayPoint[];
  showCompare: boolean;
  currentLabel: string;
  compareLabel: string;
  dayLabel: (day: number) => string;
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const { picked, setPicked, mark } = useChartPick<number>();
  const reported = points.filter((point) => point.currentCents !== null);
  const lastReported = Math.max(0, reported.length - 1);
  const active = Math.min(picked ?? lastReported, points.length - 1);
  const point = points[active];
  const axis = buildMoneyAxis(
    Math.max(
      MIN_AXIS_CENTS,
      ...points.map((row) => Math.max(row.currentCents ?? 0, showCompare ? row.compareCents : 0)),
    ),
    2,
    fmt.locale,
  );
  const span = Math.max(1, points.length - 1);
  const x = (index: number) => (index / span) * 100;
  // Refunds can briefly push a running total below zero; hold the mark on the baseline.
  const y = (cents: number) => (1 - Math.max(0, cents) / axis.maxCents) * 100;
  const path = (values: number[]) =>
    values.map((value, index) => `${index ? "L" : "M"}${x(index)} ${y(value)}`).join(" ");
  const current = path(reported.map((row) => row.currentCents ?? 0));
  // Dates past the end of the month on screen exist only in a longer comparison.
  const name = (index: number) => dayLabel(points[index].day);

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width) return;
    const ratio = (event.clientX - box.left) / box.width;
    setPicked(Math.round(Math.min(1, Math.max(0, ratio)) * span));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = {
      ArrowLeft: active - 1,
      ArrowDown: active - 1,
      ArrowRight: active + 1,
      ArrowUp: active + 1,
      Home: 0,
      End: points.length - 1,
    }[event.key];
    if (event.key === "Escape") setPicked(null);
    if (next === undefined) return;
    event.preventDefault();
    setPicked(Math.min(points.length - 1, Math.max(0, next)));
  };

  // A day still to come has nothing recorded yet.
  const currentAmount = point.currentCents === null ? "—" : fmt.money(point.currentCents);
  const ticks = [0, 9, 19, points.length - 1];
  /** A usual date too close to the picked one steps aside. Phones have less room for both, and
   * the first and last reach further, being set inwards from the edge. */
  const aside = (index: number, edge: boolean) => {
    if (picked === null) return "";
    const gap = Math.abs(x(index) - x(active));
    if (gap < (edge ? 8 : 6)) return "invisible";
    return gap < (edge ? 27 : 21) ? "invisible lg:visible" : "";
  };
  return (
    <>
      <ChartFrame
        ticks={axis.ticks}
        maxCents={axis.maxCents}
        labels={
          <>
            {ticks.map((index, position) => (
              <span
                key={index}
                className={`absolute whitespace-nowrap ${aside(index, position === 0 || position === ticks.length - 1)} ${position === 0 ? "" : position === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${x(index)}%` }}
              >
                {name(index)}
              </span>
            ))}
            {picked !== null && (
              <span
                className="absolute -top-0.5 -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-primary px-1.5 py-0.5 text-onprimary"
                // Under its line, but never past the ends of the axis.
                style={{ left: `clamp(28px, ${x(active)}%, 100% - 28px)` }}
                data-axis-day
              >
                {name(active)}
              </span>
            )}
          </>
        }
      >
        <div
          role="slider"
          tabIndex={0}
          {...mark}
          aria-label={t("chartByDay")}
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={point.day}
          aria-valuetext={
            point.currentCents === null
              ? t("chartReadoutCompareOnly", {
                  date: name(active),
                  compare: fmt.money(point.compareCents),
                })
              : showCompare
                ? t("chartReadout", {
                    date: name(active),
                    current: fmt.money(point.currentCents),
                    compare: fmt.money(point.compareCents),
                  })
                : `${name(active)}: ${fmt.money(point.currentCents)}`
          }
          onKeyDown={onKeyDown}
          onBlur={() => setPicked(null)}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") setPicked(null);
          }}
          // Sideways drags read the chart; vertical ones still scroll the page.
          className="absolute inset-0 cursor-crosshair touch-pan-y rounded-[4px] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {showCompare && (
              <path
                d={path(points.map((row) => row.compareCents))}
                fill="none"
                stroke="var(--muted)"
                strokeWidth={1.75}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={`${current} L${x(lastReported)} 100 L0 100 Z`}
              fill={`color-mix(in srgb, ${CHART_INK} 12%, transparent)`}
            />
            <path
              d={current}
              fill="none"
              stroke={CHART_INK}
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {picked !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px bg-ink opacity-30"
              style={{ left: `${x(active)}%` }}
            />
          )}
          {point.currentCents !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card"
              style={{
                left: `${x(active)}%`,
                top: `${y(point.currentCents)}%`,
                background: CHART_INK,
              }}
            />
          )}
        </div>
        {picked !== null && (
          <ChartDetails
            title={name(active)}
            total={showCompare ? undefined : currentAmount}
            parts={
              showCompare
                ? [
                    {
                      key: "current",
                      label: currentLabel,
                      amount: currentAmount,
                      ink: CHART_INK,
                    },
                    {
                      key: "compare",
                      label: compareLabel,
                      amount: fmt.money(point.compareCents),
                      ink: "var(--muted)",
                    },
                  ]
                : []
            }
            atPct={x(active)}
            clearPx={{ phone: 14, desktop: 14 }}
          />
        )}
      </ChartFrame>
      <dl
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted"
        data-chart-readout
      >
        <span className="font-medium text-ink">{name(active)}</span>
        <div className="flex items-center gap-1.5">
          <dt className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full" style={{ background: CHART_INK }} />
            {currentLabel}
          </dt>
          <dd className="font-semibold tabular-nums text-ink">{currentAmount}</dd>
        </div>
        {showCompare && (
          <div className="flex items-center gap-1.5">
            <dt className="flex items-center gap-1.5">
              <span className="w-3.5 border-t-2 border-dashed border-current" />
              {compareLabel}
            </dt>
            <dd className="font-semibold tabular-nums">{fmt.money(point.compareCents)}</dd>
          </div>
        )}
      </dl>
    </>
  );
}
