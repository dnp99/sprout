"use client";

import { DetailedSpendingAnalysis } from "@/components/overview/DetailedSpendingAnalysis";
import { useMemo } from "react";
import { ArrowDown, ArrowUp, ChevronRight, TrendingUp } from "lucide-react";
import { SpendingBarChart } from "@/components/shared/SpendingBarChart";
import { DesktopEmpty } from "@/components/web/DesktopEmpty";
import { CashFlow } from "./CashFlow";
import { formatMoney } from "@/lib/format";
import { buildTrendsReport } from "@/lib/reports";
import { latestMonthKey } from "@/lib/trends";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { useSpendingBreakdown } from "@/components/shared/useSpendingBreakdown";
import { SpendingBreakdownDialog } from "@/components/shared/SpendingBreakdownDialog";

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
  const t = useTranslations("trends");
  const fmt = useFormatters();

  const month = trendMonthKey || latestMonthKey(transactions);
  const report = useMemo(
    () => buildTrendsReport(transactions, trendPeriod, month, fmt.locale),
    [transactions, trendPeriod, month, fmt.locale],
  );
  const breakdown = useSpendingBreakdown(transactions, trendPeriod, month);

  if (transactions.length === 0) {
    return (
      <DesktopEmpty icon={TrendingUp} title={t("emptyTitle")} description={t("emptyBodyWeb")}>
        <button
          type="button"
          onClick={() => set({ webView: "import" })}
          className="rounded-[10px] border border-edge px-5 py-[11px] text-[13px] font-semibold"
        >
          {t("importPast")}
        </button>
      </DesktopEmpty>
    );
  }

  const { chart } = report;
  const chartLabel =
    report.period === "month"
      ? report.rangeLabel
      : report.period === "ytd"
        ? t("chartYtd")
        : t("chartLastMonths", { count: chart.points.length });
  const drillMonth = (key: string) => set({ trendPeriod: "month", trendMonthKey: key });

  return (
    <div className="flex flex-col">
      {/* Keep report mode controls with the right-aligned report actions.
          Cash flow's Export CSV sits directly below this control. */}
      <div className="mt-4 flex justify-end">
        <div className="report-mode-switch flex w-fit items-center gap-1 rounded-[12px] border border-edge bg-card p-1">
          {(["spending", "cashflow"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => set({ trendView: v })}
              className={`rounded-[9px] px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                trendView === v ? "bg-primary text-onprimary" : "text-muted hover:text-ink"
              }`}
            >
              {v === "spending" ? t("spending") : t("cashflow")}
            </button>
          ))}
        </div>
      </div>

      {trendView === "cashflow" ? (
        <CashFlow transactions={transactions} recurring={recurring} />
      ) : (
        <div className="mt-4 flex flex-col">
          {/* Summary stats */}
          <div className="grid grid-cols-4 gap-[13px]">
            <Stat
              label={t("totalIncome")}
              onOpen={() => breakdown.open({ total: "income" })}
              value={formatMoney(report.incomeCents)}
              sub={report.rangeLabel}
              tone="pos"
            />
            <Stat
              label={t("totalSpending")}
              onOpen={() => breakdown.open({ total: "spending" })}
              value={formatMoney(report.spendingCents)}
              sub={report.rangeLabel}
            />
            <Stat
              label={t("net")}
              onOpen={() => breakdown.open({ total: "net" })}
              value={formatMoney(report.netCents, { signed: true })}
              sub={t("savedThisPeriod")}
              tone="primary"
            />
            <Stat
              label={t("transactions")}
              onOpen={() => breakdown.open({ total: "transactions" })}
              value={report.txnCount.toLocaleString()}
              sub={t("acrossMonths", { count: report.monthsInWindow })}
            />
          </div>

          {/* Spending chart */}
          <div
            data-cozy-surface="mint"
            className="mt-[14px] rounded-[14px] border border-edge bg-card p-[18px]"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[14px] font-bold">
                  {t("spendingTitle")} · {chartLabel}
                </div>
                <div className="mt-0.5 text-[11.5px] text-muted">
                  {chart.granularity === "day" ? t("hintDailyWeb") : t("clickToDrill")}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[22px] font-bold tracking-[-0.02em] tabular-nums">
                  {formatMoney(chart.totalCents)}
                  {report.period === "month" && chart.changePct !== null && (
                    <span
                      className={`ml-1 inline-flex items-center gap-0.5 text-[12.5px] font-semibold ${chart.changePct <= 0 ? "text-green" : "text-primary"}`}
                    >
                      {chart.changePct <= 0 ? (
                        <ArrowDown size={13} strokeWidth={2.5} />
                      ) : (
                        <ArrowUp size={13} strokeWidth={2.5} />
                      )}
                      {Math.abs(chart.changePct)}%
                    </span>
                  )}
                </div>
                {report.period === "month" && chart.comparisonLabel && (
                  <div className="mt-0.5 text-[10.5px] font-medium text-muted">
                    {chart.comparisonThroughDay === null
                      ? t("vsRange", { range: chart.comparisonLabel })
                      : t("vsRangeThroughDay", {
                          range: chart.comparisonLabel,
                          day: chart.comparisonThroughDay,
                        })}
                  </div>
                )}
              </div>
            </div>
            <SpendingBarChart chart={chart} onSelectMonth={drillMonth} />
          </div>

          {/* By category + frequent spots / top movers */}
          <div className="mt-[14px] grid grid-cols-[1.35fr_1fr] items-stretch gap-[14px]">
            <div
              data-cozy-surface="peach"
              className="rounded-[14px] border border-edge bg-card p-[16px_18px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-bold">{t("byCategoryLabel")}</span>
                <span className="text-[11px] text-muted">{report.rangeLabel}</span>
              </div>
              {report.byCategory.length === 0 ? (
                <div className="mt-3 text-[12.5px] text-muted">{t("noSpendingPeriod")}</div>
              ) : (
                report.byCategory.slice(0, 5).map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => breakdown.open({ category: c.name })}
                    className="mt-1 block min-h-11 w-full rounded-[8px] p-1 text-left hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="flex items-start justify-between gap-2 text-[12.5px] font-semibold">
                      <span className="min-w-0 break-words">{c.name}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        {formatMoney(c.cents)}
                        <span className="ml-1 font-medium text-muted">{Math.round(c.pct)}%</span>
                        <ChevronRight
                          size={14}
                          className="shrink-0 text-muted"
                          aria-hidden="true"
                        />
                      </span>
                    </span>
                    <span className="mt-1.5 block h-[7px] overflow-hidden rounded-full bg-track">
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
                ))
              )}
            </div>

            <div className="flex flex-col gap-[14px]">
              <div
                data-cozy-surface="sky"
                className="rounded-[14px] border border-edge bg-card p-[15px_16px]"
              >
                <div className="text-[13.5px] font-bold">{t("frequentSpotsLabel")}</div>
                <div className="mt-px text-[10.5px] text-muted">{t("mostVisits")}</div>
                {report.frequentSpots.slice(0, 3).map((m) => (
                  <div key={m.name} className="mt-2.5 flex items-center justify-between">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                      {m.name}{" "}
                      <span className="font-normal text-muted">· {formatMoney(m.cents)}</span>
                    </span>
                    <span className="ml-2 text-[11.5px] font-semibold text-primary">
                      {m.count} visit{m.count === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>

              <div
                data-cozy-surface="butter"
                className="rounded-[14px] border border-edge bg-card p-[15px_16px]"
              >
                <div className="text-[13.5px] font-bold">{t("topMovers")}</div>
                <div className="mt-px text-[10.5px] text-muted">
                  {t("vsRange", { range: report.previousRangeLabel })}
                </div>
                {report.topMovers.length === 0 ? (
                  <div className="mt-2.5 text-[12.5px] text-muted">{t("noChange")}</div>
                ) : (
                  report.topMovers.slice(0, 3).map((m) => (
                    <div key={m.name} className="mt-2.5 flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold">{m.name}</span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[12.5px] font-semibold ${m.deltaCents < 0 ? "text-green" : "text-primary"}`}
                      >
                        {m.deltaCents < 0 ? (
                          <ArrowDown size={13} strokeWidth={2.5} />
                        ) : (
                          <ArrowUp size={13} strokeWidth={2.5} />
                        )}
                        {formatMoney(Math.abs(m.deltaCents))}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          <SpendingBreakdownDialog report={report} breakdown={breakdown} />
        </div>
      )}
      <DetailedSpendingAnalysis />
    </div>
  );
}

/** One summary tile — `pos` colors the value green, `primary` terracotta. */
function Stat({
  label,
  value,
  sub,
  tone,
  onOpen,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "pos" | "primary";
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      data-cozy-surface={tone === "pos" ? "mint" : tone === "primary" ? "peach" : "butter"}
      className="rounded-[14px] border border-edge bg-card p-[13px_15px] text-left hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="flex justify-between gap-1 text-[10px] font-bold uppercase tracking-[.05em] text-muted">
        {label}
        <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
      </span>
      <span
        className={`mt-1 block text-[22px] font-bold tracking-[-0.02em] tabular-nums ${tone === "pos" ? "text-green" : tone === "primary" ? "text-primary" : ""}`}
      >
        {value}
      </span>
      <span className="mt-px block text-[10.5px] text-muted">{sub}</span>
    </button>
  );
}
