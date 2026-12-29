"use client";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { CategoryPath } from "@/components/shared/CategoryPath";
import { MonthTransactionCount } from "@/components/shared/MonthTransactionCount";
import { dayRowTotals, type DayRow } from "@/lib/transactions/day-groups";
import { topSpending } from "@/lib/transactions/top-spending";

export interface SummaryCategory {
  label: string;
  icon: ReactNode;
}

/** What the listed records add up to, for either ledger. It follows the applied filters,
 * and its totals use the same rules as the day headings. */
export function TransactionSummary({
  rows,
  categoryRows,
  categoryOf,
  describe,
  selectedIds,
  onSelect,
  dateScope,
  month,
  monthlyCount,
  excludedCount = 0,
  reimbursementCount = 0,
  onClose,
}: {
  rows: DayRow[];
  /** The same records before narrowing to a category, so the top categories stay listed
   * once one is chosen and the reader can go straight to another. */
  categoryRows: DayRow[];
  /** The category a record's spending belongs to. */
  categoryOf: (recordId: string) => string | null;
  describe: (categoryId: string) => SummaryCategory | undefined;
  selectedIds: string[];
  /** Narrows the list to a category, or widens it again when it is already chosen. */
  onSelect: (categoryId: string) => void;
  dateScope: "all" | "month" | "range";
  month: string;
  monthlyCount: number;
  excludedCount?: number;
  reimbursementCount?: number;
  onClose: () => void;
}) {
  const t = useTranslations("txns");
  const g = useTranslations("groups");
  const fmt = useFormatters();
  const { spentCents, incomeCents } = dayRowTotals(rows);
  const net = incomeCents - spentCents;
  const top = topSpending(
    categoryRows.map((row) => ({ categoryId: categoryOf(row.id), spentCents: row.spentCents })),
    undefined,
    selectedIds.length === 1 ? selectedIds[0] : undefined,
  );
  const figure = (label: string, value: string, className = "text-ink") => (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`font-semibold tabular-nums ${className}`}>{value}</dd>
    </div>
  );
  return (
    <aside
      aria-label={t("summary")}
      className="cozy-transaction-summary slim-scrollbar w-[220px] flex-none self-start overflow-y-auto rounded-[14px] border border-edge bg-card p-4 text-[13px] xl:w-[260px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-ink">{t("summary")}</h2>
          <p className="text-meta text-muted">
            {dateScope === "month"
              ? fmt.monthKey(month)
              : dateScope === "range"
                ? t("dateRange")
                : g("allDates")}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeSummary")}
          title={t("closeSummary")}
          className="-mr-2 -mt-2 flex h-9 w-9 flex-none items-center justify-center rounded-[8px] text-muted hover:bg-track hover:text-ink"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-3 space-y-2">
        {figure(t("summaryRecords"), rows.length.toLocaleString(fmt.locale))}
        {figure(
          t("chipIncome"),
          fmt.money(incomeCents),
          incomeCents > 0 ? "text-green" : "text-ink",
        )}
        {figure(t("summarySpending"), fmt.money(spentCents))}
        <div className="border-t border-edge pt-2">
          {figure(
            t("summaryNet"),
            fmt.money(net, { signed: net !== 0 }),
            net > 0 ? "text-green" : "text-ink",
          )}
        </div>
      </dl>
      {(excludedCount > 0 || reimbursementCount > 0 || monthlyCount !== rows.length) && (
        <div className="mt-2 space-y-1 text-meta text-muted">
          {excludedCount > 0 && <p>{t("excludedFromTotal", { count: excludedCount })}</p>}
          {reimbursementCount > 0 && (
            <p>{t("reimbursementsIncluded", { count: reimbursementCount })}</p>
          )}
          {monthlyCount !== rows.length && (
            <p>
              <MonthTransactionCount month={month} count={monthlyCount} />
            </p>
          )}
        </div>
      )}
      {top.length > 0 && (
        <section className="mt-4 border-t border-edge pt-3">
          <h3 className="text-label font-semibold text-muted">{t("topCategories")}</h3>
          <ul className="-mx-2 mt-1">
            {top.map(({ categoryId, spentCents: cents }) => {
              const category = categoryId ? describe(categoryId) : undefined;
              const content = (
                <>
                  <span className="flex w-5 flex-none justify-center">{category?.icon}</span>
                  <CategoryPath label={category?.label ?? t("uncategorized")} />
                  <span className="font-semibold tabular-nums">{fmt.money(cents)}</span>
                </>
              );
              const row =
                "flex min-h-9 w-full items-center gap-2 rounded-[8px] px-2 text-left text-ink";
              return (
                <li key={categoryId ?? "none"}>
                  {categoryId && category ? (
                    <button
                      type="button"
                      aria-pressed={selectedIds.includes(categoryId)}
                      title={category.label}
                      onClick={() => onSelect(categoryId)}
                      className={`${row} hover:bg-track aria-pressed:bg-primary-soft`}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className={row}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}
