"use client";

import { DetailedSpendingAnalysis } from "@/components/overview/DetailedSpendingAnalysis";
import { MobileReportStat as MStat } from "@/components/shared/MobileReportStat";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, ChevronRight, TrendingUp } from "lucide-react";
import { CashFlow } from "./CashFlow";
import { SpendingBarChart } from "@/components/shared/SpendingBarChart";
import { formatMoney } from "@/lib/format";
import { buildTrendsReport, type TrendPeriod } from "@/lib/reports";
import type { Transaction, RecurringItem } from "@/lib/types";
import type { CashFlowScope } from "@/components/shared/useCashFlow";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { useSpendingBreakdown } from "@/components/shared/useSpendingBreakdown";
import { SpendingBreakdownDialog } from "@/components/shared/SpendingBreakdownDialog";
import { latestMonthKey } from "@/lib/trends";

export function Trends() {
  const { transactions, recurring, trendPeriod, trendMonthKey, trendView, set } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      recurring: s.recurring,
      trendPeriod: s.trendPeriod,
      trendMonthKey: s.trendMonthKey,
      trendView: s.trendView,
      set: s.set,
    })),
  );

  return (
    <>
      <MobileTrendsReport
        transactions={transactions}
        recurring={recurring}
        trendPeriod={trendPeriod}
        trendMonthKey={trendMonthKey}
        trendView={trendView}
        onViewChange={(trendView) => set({ trendView })}
        onDrillMonth={(trendMonthKey) => set({ trendPeriod: "month", trendMonthKey })}
      />
      <div className="px-4">
        <DetailedSpendingAnalysis />
      </div>
    </>
  );
}

/** Both ledgers render the same mobile report; the caller owns selection and
 * ledger data so changing Group reports cannot mutate Personal report state. */
export function MobileTrendsReport({
  transactions,
  recurring,
  trendPeriod,
  trendMonthKey,
  trendView,
  onViewChange,
  onDrillMonth,
  cashFlowScope,
  className = "px-4 pt-1.5",
}: {
  transactions: Transaction[];
  recurring: RecurringItem[];
  trendPeriod: TrendPeriod;
  trendMonthKey: string;
  trendView: "cashflow" | "spending";
  onViewChange: (view: "cashflow" | "spending") => void;
  onDrillMonth: (month: string) => void;
  cashFlowScope?: CashFlowScope;
  className?: string;
}) {
  const t = useTranslations("trends");
  const fmt = useFormatters();

  const month = trendMonthKey || latestMonthKey(transactions);
  const report = useMemo(
    () => buildTrendsReport(transactions, trendPeriod, month, fmt.locale),
    [transactions, trendPeriod, month, fmt.locale],
  );
  const breakdown = useSpendingBreakdown(transactions, trendPeriod, month);

  const { chart } = report;
  const chartLabel =
    report.period === "month"
      ? report.rangeLabel
      : report.period === "ytd"
        ? t("chartYtd")
        : t("chartLastMonths", { count: chart.points.length });
  const chartHint = report.period === "month" ? t("hintDaily") : t("hintTap");
  const drillMonth = onDrillMonth;

  return (
    <div className={className}>
      {/* Cash flow ⇄ Spending mode toggle (plan 012). */}
      <div className="flex items-center gap-1 rounded-[10px] border border-edge bg-card p-1">
        {(["cashflow", "spending"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onViewChange(v)}
            className={`min-h-11 flex-1 rounded-[8px] py-1.5 text-[13px] font-semibold transition ${
              trendView === v ? "bg-primary text-onprimary" : "text-muted"
            }`}
          >
            {v === "cashflow" ? t("cashflow") : t("spending")}
          </button>
        ))}
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-col items-center px-6 pb-4 pt-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-track">
            <TrendingUp size={26} strokeWidth={1.8} className="text-muted" />
          </span>
          <div className="mt-4 text-[15px] font-semibold text-ink">{t("emptyTitle")}</div>
          <div className="mt-[5px] text-[12px] font-medium leading-[1.5] text-muted">
            {t("emptyBodyMobile")}
          </div>
        </div>
      ) : trendView === "cashflow" ? (
        <CashFlow transactions={transactions} recurring={recurring} scope={cashFlowScope} />
      ) : (
        <>
          {/* Summary stats */}
          <div className="mt-[11px] grid grid-cols-2 gap-2">
            <MStat
              label={t("income")}
              value={formatMoney(report.incomeCents)}
              tone="pos"
              filled
              onOpen={() => breakdown.open({ total: "income" })}
            />
            <MStat
              label={t("spending")}
              value={formatMoney(report.spendingCents)}
              onOpen={() => breakdown.open({ total: "spending" })}
            />
            <MStat
              label={t("net")}
              value={formatMoney(report.netCents, { signed: true })}
              tone="primary"
              onOpen={() => breakdown.open({ total: "net" })}
            />
            <MStat
              label={t("transactions")}
              value={report.txnCount.toLocaleString()}
              onOpen={() => breakdown.open({ total: "transactions" })}
            />
          </div>

          {/* Spending chart */}
          <div className="mt-[11px] rounded-[10px] border border-edge p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-muted">
                {t("spendingTitle")} · {chartLabel}
              </span>
              <span className="text-[10.5px] font-medium text-muted">{chartHint}</span>
            </div>
            <div className="mt-[3px]">
              <div className="flex items-baseline gap-2">
                <span className="text-[22px] font-bold tracking-[-.02em] tabular-nums text-ink">
                  {formatMoney(chart.totalCents)}
                </span>
                {report.period === "month" && chart.changePct !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11.5px] font-semibold ${chart.changePct <= 0 ? "text-green" : "text-primary"}`}
                  >
                    {chart.changePct <= 0 ? (
                      <ArrowDown size={12} strokeWidth={2.5} />
                    ) : (
                      <ArrowUp size={12} strokeWidth={2.5} />
                    )}
                    {Math.abs(chart.changePct)}%
                  </span>
                )}
              </div>
              {report.period === "month" && chart.comparisonLabel && (
                <div className="text-[9.5px] font-medium text-muted">
                  {chart.comparisonThroughDay === null
                    ? t("vsRange", { range: chart.comparisonLabel })
                    : t("vsRangeThroughDay", {
                        range: chart.comparisonLabel,
                        day: chart.comparisonThroughDay,
                      })}
                </div>
              )}
            </div>
            <SpendingBarChart compact chart={chart} onSelectMonth={drillMonth} />
          </div>

          {/* By category */}
          {report.byCategory.length > 0 && (
            <div className="mt-[11px] rounded-[10px] border border-edge p-3">
              <div className="text-[11px] font-medium text-muted">
                {t("byCategoryLabel")} · {report.rangeLabel}
              </div>
              {report.byCategory.slice(0, 4).map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => breakdown.open({ category: c.name })}
                  className="mt-1 block min-h-11 w-full rounded-[8px] p-1 text-left hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="flex items-start justify-between gap-2 text-[11.5px] font-semibold">
                    <span className="min-w-0 break-words">{c.name}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      {formatMoney(c.cents)}{" "}
                      <span className="font-medium text-muted">{Math.round(c.pct)}%</span>
                      <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                    <span
                      className="progress-fill block h-full rounded-full"
                      style={{
                        width: `${c.pct}%`,
                        background:
                          "color-mix(in srgb, var(--primary) var(--progress-color-weight, 72%), var(--card))",
                      }}
                    />
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Frequent spots */}
          {report.frequentSpots.length > 0 && (
            <div className="mt-[11px] rounded-[10px] border border-edge p-3">
              <div className="text-[11px] font-medium text-muted">
                {t("frequentSpotsLabel")} · {t("mostVisits").toLowerCase()}
              </div>
              <div className="mt-2 flex flex-col gap-2">
                {report.frequentSpots.slice(0, 3).map((m) => (
                  <div key={m.name} className="flex items-center justify-between">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
                      {m.name}
                      <span className="ml-1 font-medium text-muted">· {formatMoney(m.cents)}</span>
                    </span>
                    <span className="ml-2 text-[11.5px] font-semibold tabular-nums text-primary">
                      {m.count} visit{m.count === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <SpendingBreakdownDialog report={report} breakdown={breakdown} />
          {/* Top movers */}
          {report.topMovers.length > 0 && (
            <div className="mt-[11px] rounded-[10px] border border-edge p-3">
              <div className="text-[11px] font-medium text-muted">
                {t("topMovers")} · {t("vsRange", { range: report.previousRangeLabel })}
              </div>
              <div className="mt-2 flex flex-col gap-2">
                {report.topMovers.slice(0, 3).map((m) => (
                  <div key={m.name} className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-ink">{m.name}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[12.5px] font-semibold ${m.deltaCents < 0 ? "text-green" : "text-primary"}`}
                    >
                      {m.deltaCents < 0 ? (
                        <ArrowDown size={12} strokeWidth={2.5} />
                      ) : (
                        <ArrowUp size={12} strokeWidth={2.5} />
                      )}
                      {formatMoney(Math.abs(m.deltaCents))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
