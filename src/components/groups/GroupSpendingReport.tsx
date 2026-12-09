"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { buildTrendsReport, type TrendPeriod } from "@/lib/reports";
import type { Transaction } from "@/lib/types";
import { futureReportPoints } from "@/lib/groups/report-presentation";
import { SpendingBarChart } from "@/components/shared/SpendingBarChart";
import { GroupReportCard, GroupReportKpis, GroupReportRows } from "./GroupReportCards";
import { SpendingBreakdownDialog } from "@/components/shared/SpendingBreakdownDialog";
import { useSpendingBreakdown } from "@/components/shared/useSpendingBreakdown";

/** Group owns the scope; the established Personal report engine owns all cents. */
export function GroupSpendingReport({
  transactions,
  period,
  month,
  onDrillMonth,
  memberName,
  shareCents,
  paidCents,
}: {
  transactions: Transaction[];
  period: TrendPeriod;
  month: string;
  onDrillMonth: (month: string) => void;
  /** Signed-in member's name, for the personalized share/paid card labels. */
  memberName?: string;
  /** The viewer's split-adjusted cost across the window (see memberWindowShareCents). */
  shareCents: number;
  /** What the viewer actually fronted across the window (see memberWindowPaidCents). */
  paidCents: number;
}) {
  const t = useTranslations("trends");
  const group = useTranslations("groupTrends");
  const groups = useTranslations("groups");
  const fmt = useFormatters();
  const report = useMemo(
    () => buildTrendsReport(transactions, period, month, fmt.locale),
    [transactions, period, month, fmt.locale],
  );
  const chart = report.chart;
  const breakdown = useSpendingBreakdown(transactions, period, month);
  // Spending view omits Income and Net; it surfaces the viewer's own share and
  // what they fronted instead, mirroring the group overview cards.
  const stats = {
    spending: { label: t("totalSpending"), value: fmt.money(report.spendingCents) },
    share: {
      label: memberName ? groups("memberShare", { name: memberName }) : groups("yourShare"),
      value: fmt.money(shareCents),
    },
    paid: {
      label: memberName ? groups("memberPaid", { name: memberName }) : groups("youPaid"),
      value: fmt.money(paidCents),
    },
    transactions: { label: t("transactions"), value: report.txnCount.toLocaleString(fmt.locale) },
  };
  const future = futureReportPoints(
    transactions,
    chart.points.map((point) => point.key),
  );
  const comparison = chart.comparisonLabel
    ? chart.comparisonThroughDay === null
      ? t("vsRange", { range: chart.comparisonLabel })
      : t("vsRangeThroughDay", { range: chart.comparisonLabel, day: chart.comparisonThroughDay })
    : undefined;
  return (
    <div className="space-y-4">
      <p className="text-meta text-muted" data-report-scope>
        {group("fullPeriodScope", {
          range: period === "month" ? fmt.monthKey(month) : report.rangeLabel,
        })}
        {future.count > 0 && (
          <span className="mt-1 block">{group("futureIncluded", { count: future.count })}</span>
        )}
      </p>
      <GroupReportKpis
        items={[
          { ...stats.spending, onOpen: () => breakdown.open({ total: "spending" }) },
          stats.share,
          stats.paid,
          { ...stats.transactions, onOpen: () => breakdown.open({ total: "transactions" }) },
        ]}
      />
      <GroupReportCard
        title={`${t("spendingTitle")} · ${report.rangeLabel}`}
        subtitle={chart.granularity === "day" ? t("hintDailyWeb") : t("clickToDrill")}
        action={
          chart.changePct !== null && period === "month" ? (
            <span
              className={`text-label font-semibold tabular-nums ${chart.changePct <= 0 ? "text-green" : "text-danger"}`}
            >
              {chart.changePct > 0 ? "+" : ""}
              {chart.changePct}%
            </span>
          ) : undefined
        }
      >
        {comparison && <p className="mb-3 text-meta text-muted">{comparison}</p>}
        <SpendingBarChart
          key={`${period}:${month}`}
          chart={chart}
          onSelectMonth={onDrillMonth}
          expanded
          futureKeys={future.keys}
        />
        {future.keys.length > 0 && (
          <p className="mt-2 text-meta text-muted">
            {group(chart.granularity === "day" ? "futureLegend" : "futureMonthlyLegend")}
          </p>
        )}
      </GroupReportCard>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <GroupReportCard title={t("byCategoryLabel")} subtitle={report.rangeLabel}>
          <GroupReportRows
            key={`${period}:${month}`}
            empty={t("noSpendingPeriod")}
            rows={report.byCategory.map((row) => ({
              id: row.name,
              label: row.name,
              value: fmt.money(row.cents),
              detail: `${Math.round(row.pct)}%`,
              onOpen: () => breakdown.open({ category: row.name }),
            }))}
          />
        </GroupReportCard>
        <GroupReportCard title={t("frequentSpotsLabel")} subtitle={t("mostVisits")}>
          <GroupReportRows
            key={`${period}:${month}`}
            empty={t("noSpendingPeriod")}
            rows={report.frequentSpots.map((row) => ({
              id: row.name,
              label: row.name,
              value: fmt.money(row.cents),
              detail: group("visits", { count: row.count }),
            }))}
          />
        </GroupReportCard>
        <GroupReportCard
          title={t("topMovers")}
          subtitle={t("vsRange", { range: report.previousRangeLabel })}
        >
          <GroupReportRows
            key={`${period}:${month}`}
            empty={t("noChange")}
            rows={report.topMovers.map((row) => ({
              id: row.name,
              label: row.name,
              value: fmt.money(row.deltaCents, { signed: true }),
              tone: row.deltaCents <= 0 ? "positive" : "negative",
            }))}
          />
        </GroupReportCard>
      </div>
      <SpendingBreakdownDialog report={report} breakdown={breakdown} groupLedger />
    </div>
  );
}
