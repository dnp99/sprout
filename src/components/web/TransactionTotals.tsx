"use client";

import type { ReactNode } from "react";
import { MonthTransactionCount } from "@/components/shared/MonthTransactionCount";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";

/** Totals describe the visible selection, including explicit exclusion/refund
 * notes so moving workspace actions cannot change their accounting meaning. */
export function TransactionTotals({
  count,
  dateScope,
  excludedCount,
  reimbursementCount,
  totalCents,
  month,
  monthlyCount,
  pagination,
}: {
  count: number;
  dateScope: "all" | "month" | "range";
  excludedCount: number;
  reimbursementCount: number;
  totalCents: number;
  month?: string;
  monthlyCount?: number;
  pagination?: ReactNode;
}) {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  const g = useTranslations("groups");
  const scope =
    dateScope === "range"
      ? t("dateRange")
      : g(dateScope === "month" ? "selectedMonth" : "allDates");
  return (
    <div className="cozy-transaction-total flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-edge px-3 py-3">
      <span className="flex min-w-0 flex-1 flex-col text-[12px] font-medium text-muted">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold text-ink">{t("matchingCount", { count })}</span>
          <span>
            <span aria-hidden="true">· </span>
            {scope}
          </span>
          {month && monthlyCount !== undefined && (
            <span className="text-subtle">
              <span aria-hidden="true">· </span>
              <MonthTransactionCount month={month} count={monthlyCount} />
            </span>
          )}
        </span>
        {excludedCount > 0 && (
          <span className="text-[11px] text-subtle">
            {t("excludedFromTotal", { count: excludedCount })}
          </span>
        )}
        {reimbursementCount > 0 && (
          <span className="text-[11px] text-subtle">
            {t("reimbursementsIncluded", { count: reimbursementCount })}
          </span>
        )}
      </span>
      {pagination && <div className="desktop-transaction-pagination">{pagination}</div>}
      <span className="ml-auto flex shrink-0 flex-col items-end">
        <span className="text-[10px] font-semibold uppercase tracking-[.1em] text-subtle">
          {t("visibleTotal")}
        </span>
        <span
          className={`mt-0.5 text-[16px] font-bold tabular-nums ${totalCents >= 0 ? "text-green" : "text-ink"}`}
        >
          {fmt.money(totalCents, { signed: true })}
        </span>
      </span>
    </div>
  );
}
