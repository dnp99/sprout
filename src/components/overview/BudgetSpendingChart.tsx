"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { localCalendarDate } from "@/lib/calendar";
import { spendingLine } from "@/lib/spending-line";
import type { Transaction } from "@/lib/types";
import { CHART_INK, MIN_AXIS_CENTS } from "@/components/trends/trends-ui";

/** Room above the highest mark, so the budget line and its label stay inside. */
const HEADROOM = 1.12;
/** Day labels closer than this (in % of the width) would touch. */
const LABEL_GAP = 14;

/** Desktop budget card: spending added up day by day against the budget. It shows
 * only what is recorded, with no pace or projection. Trends has the full chart
 * with keyboard access; here the label carries the same figures. */
export function BudgetSpendingChart({
  records,
  month,
  budget,
}: {
  records: Transaction[];
  month: string;
  /** Null when no budget is set: the line stands alone. */
  budget: number | null;
}) {
  const t = useTranslations("dashboard"),
    c = useTranslations("everydayCalendar"),
    fmt = useFormatters();
  const today = localCalendarDate();
  const [hovered, setHovered] = useState<number | null>(null);
  const { totals, days, todayIndex } = useMemo(
    () => spendingLine(records, month, today),
    [records, month, today],
  );
  const max = Math.max(MIN_AXIS_CENTS, budget ?? 0, ...totals) * HEADROOM;
  const x = (index: number) => (index / (days - 1)) * 100;
  // Refunds can push a running total below zero; hold the line on the baseline.
  const y = (cents: number) => (1 - Math.max(0, cents) / max) * 100;
  const path = totals.map((cents, i) => `${i ? "L" : "M"}${x(i)} ${y(cents)}`).join(" ");
  const last = totals.length - 1;
  const active = hovered === null ? last : Math.min(hovered, last);
  const dayLabel = (index: number) =>
    new Intl.DateTimeFormat(fmt.locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(
      new Date(`${month}-${String(index + 1).padStart(2, "0")}T12:00:00Z`),
    );
  const todayX = todayIndex === null ? null : x(todayIndex);
  const clear = (position: number) => todayX === null || Math.abs(todayX - position) >= LABEL_GAP;
  const summary = t("spentByDay", {
    amount: fmt.money(totals[last] ?? 0),
    date: dayLabel(Math.max(0, last)),
  });
  return (
    <div className="budget-chart" data-budget-chart>
      <div
        role="img"
        aria-label={budget ? `${summary} ${t("budget")}: ${fmt.money(budget)}` : summary}
        className="budget-chart-plot"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          if (!box.width) return;
          const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
          setHovered(Math.round(ratio * (days - 1)));
        }}
        onPointerLeave={() => setHovered(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {last >= 0 && (
            <>
              <path
                d={`${path} L${x(last)} 100 L0 100 Z`}
                fill={`color-mix(in srgb, ${CHART_INK} 12%, transparent)`}
              />
              <path
                d={path}
                fill="none"
                stroke={CHART_INK}
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
        {budget !== null && (
          <span className="budget-chart-limit" style={{ top: `${y(budget)}%` }}>
            <span className="text-meta text-muted">{t("budget")}</span>
          </span>
        )}
        {active >= 0 && (
          <span
            className="budget-chart-dot"
            style={{ left: `${x(active)}%`, top: `${y(totals[active])}%`, background: CHART_INK }}
          />
        )}
        {hovered !== null && active >= 0 && (
          <span
            className="budget-chart-readout text-meta tabular-nums"
            data-side={x(active) > 60 ? "left" : "right"}
            style={{ left: `${x(active)}%`, top: `${y(totals[active])}%` }}
          >
            {dayLabel(active)}{" "}
            <strong className="font-semibold">{fmt.money(totals[active])}</strong>
          </span>
        )}
      </div>
      <div className="budget-chart-days text-meta text-muted" aria-hidden="true">
        {clear(0) && <span className="left-0">{dayLabel(0)}</span>}
        {todayX !== null && (
          <span
            className={`font-medium text-ink ${todayX < 5 ? "" : todayX > 95 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${todayX}%` }}
          >
            {c("today")}
          </span>
        )}
        {clear(100) && <span className="right-0">{dayLabel(days - 1)}</span>}
      </div>
    </div>
  );
}
