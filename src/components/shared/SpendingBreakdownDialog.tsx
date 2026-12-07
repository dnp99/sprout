"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { TrendsReport } from "@/lib/reports";
import { SpendingReportTransactions } from "./SpendingReportTransactions";
import type { useSpendingBreakdown } from "./useSpendingBreakdown";

/** The same breakdown content opens from the desktop tiles and compact mobile report. */
export function SpendingBreakdownDialog({
  report,
  breakdown,
  groupLedger = false,
}: {
  report: TrendsReport;
  breakdown: ReturnType<typeof useSpendingBreakdown>;
  groupLedger?: boolean;
}) {
  const t = useTranslations("trends");
  const fmt = useFormatters();
  const { selection } = breakdown;
  if (!selection) return null;
  const totals = {
    income: [t("totalIncome"), fmt.money(report.incomeCents)],
    spending: [t("totalSpending"), fmt.money(report.spendingCents)],
    net: [t("net"), fmt.money(report.netCents, { signed: true })],
    transactions: [t("transactions"), report.txnCount.toLocaleString(fmt.locale)],
  };
  const [title, total] =
    "category" in selection
      ? [selection.category, fmt.money(breakdown.categoryCents)]
      : totals[selection.total];
  return (
    <SpendingReportTransactions
      title={title}
      total={total}
      range={report.rangeLabel}
      rows={breakdown.rows}
      onClose={breakdown.close}
      groupLedger={groupLedger}
    />
  );
}
