"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildFlowAxis } from "@/lib/chart-axis";
import type { CashFlowSummary } from "@/lib/cash-flow";
import type { TrendsFlowPoint } from "@/lib/trends-page";
import { MonthBar, MonthChart } from "./MonthChart";
import { CHART_INK, CHART_INK_SOFT, MIN_AXIS_CENTS, trendsFocus } from "./trends-ui";

/** Income rises and spending hangs from one zero line, so a month's two bars can
 * be weighed against each other; the line across them is what was left. */
export function TrendsFlowBars({
  points,
  summary,
  onOpenMonth,
  onOpenIncome,
  onOpenSpending,
}: {
  points: TrendsFlowPoint[];
  summary: CashFlowSummary;
  onOpenMonth: (month: string) => void;
  onOpenIncome: () => void;
  onOpenSpending: () => void;
}) {
  const t = useTranslations("trendsPage");
  const trends = useTranslations("trends");
  const fmt = useFormatters();
  const axis = buildFlowAxis(
    Math.max(MIN_AXIS_CENTS, ...points.flatMap((p) => [p.incomeCents, p.netCents])),
    Math.max(MIN_AXIS_CENTS, ...points.flatMap((p) => [p.spendingCents, -p.netCents])),
    fmt.locale,
  );
  const span = axis.maxCents - axis.minCents;
  const height = (cents: number) => (Math.max(0, cents) / span) * 100;
  const zeroPct = (-axis.minCents / span) * 100;
  const x = (index: number) => ((index + 0.5) / points.length) * 100;
  const y = (cents: number) => ((axis.maxCents - cents) / span) * 100;
  const legend = [
    {
      label: trends("income"),
      cents: summary.incomeCents,
      color: CHART_INK,
      onOpen: onOpenIncome,
    },
    {
      label: trends("spending"),
      cents: summary.expenseCents,
      color: CHART_INK_SOFT,
      onOpen: onOpenSpending,
    },
  ];
  return (
    <>
      <MonthChart
        axis={axis}
        label={t("chartFlow")}
        onOpenMonth={onOpenMonth}
        columns={points.map((point) => {
          const values = {
            month: fmt.monthKey(point.key),
            income: fmt.money(point.incomeCents),
            spending: fmt.money(point.spendingCents),
            net: fmt.money(point.netCents, { signed: true }),
          };
          return {
            key: point.key,
            name: t("openFlowMonth", values),
            parts: [
              {
                key: "income",
                label: trends("income"),
                amount: values.income,
                ink: CHART_INK,
              },
              {
                key: "spending",
                label: trends("spending"),
                amount: values.spending,
                ink: CHART_INK_SOFT,
              },
              { key: "net", label: trends("net"), amount: values.net, ink: "var(--fg)" },
            ],
            mark: (
              <>
                <MonthBar
                  heightPct={height(point.incomeCents)}
                  fromPct={zeroPct}
                  background={CHART_INK}
                />
                <MonthBar
                  down
                  heightPct={height(point.spendingCents)}
                  fromPct={zeroPct}
                  background={CHART_INK_SOFT}
                />
              </>
            ),
          };
        })}
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span
            className="absolute inset-x-0 border-t border-ink opacity-40"
            style={{ top: `${y(0)}%` }}
          />
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {/* The wider stroke in the card's colour keeps the line clear of the bars. */}
            {(["stroke-card", "stroke-ink"] as const).map((stroke) => (
              <polyline
                key={stroke}
                className={stroke}
                points={points.map((point, index) => `${x(index)},${y(point.netCents)}`).join(" ")}
                fill="none"
                strokeWidth={stroke === "stroke-card" ? 5 : 2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {points.map((point, index) => (
            <span
              key={point.key}
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-ink"
              style={{ left: `${x(index)}%`, top: `${y(point.netCents)}%` }}
            />
          ))}
        </div>
      </MonthChart>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-label text-muted">
        {legend.map(({ label, cents, color, onOpen }) => (
          <button
            key={label}
            type="button"
            aria-haspopup="dialog"
            onClick={onOpen}
            className={`flex min-h-11 items-center gap-1.5 rounded-[8px] px-1.5 first:-ml-1.5 hover:bg-track ${trendsFocus}`}
          >
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />
            {label}
            <span className="font-semibold tabular-nums text-ink">{fmt.money(cents)}</span>
          </button>
        ))}
        <span className="flex items-center gap-1.5 px-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-ink" />
          {trends("net")}
        </span>
      </div>
    </>
  );
}
