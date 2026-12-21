"use client";

import { useTranslations } from "next-intl";
import { MonthlyBudgetHeading } from "@/components/shared/MonthlyBudgetHeading";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { BudgetTotals } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";

/** The Budget page's summary, shared by Personal and Group. `compact` is the
 *  phone density. */
export function MonthlyBudgetCard({
  view,
  monthLabel,
  onEdit,
  compact = false,
  hasBudget = true,
}: {
  view: BudgetTotals;
  monthLabel: string;
  /** Omit when the viewer cannot edit (an archived group). */
  onEdit?: () => void;
  compact?: boolean;
  /** False replaces empty meters with a prompt to set a budget. */
  hasBudget?: boolean;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const money = (cents: number) => formatMoney(cents, { locale });
  const barHeight = compact ? 7 : 8;
  if (!hasBudget)
    return (
      <div
        data-cozy-surface="butter"
        className={`rounded-[14px] border border-edge bg-card ${compact ? "p-4" : "p-5"}`}
      >
        <h2 className="text-[15px] font-bold text-ink">
          {t("noBudgetYet", { month: monthLabel })}
        </h2>
        <p className="mt-1.5 text-body text-muted">
          {t(onEdit ? "spentSoFar" : "spentAmount", { amount: money(view.spentCents) })}
        </p>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="mt-4 min-h-11 w-full rounded-[12px] bg-primary px-4 text-body font-semibold text-onprimary"
          >
            {t("setBudget")}
          </button>
        )}
      </div>
    );
  return (
    <div
      data-cozy-surface="butter"
      className={`rounded-[14px] border border-edge bg-card ${compact ? "p-4" : "p-5"}`}
    >
      <MonthlyBudgetHeading
        amountCents={view.budgetCents}
        label={t("monthlyBudget")}
        editLabel={t("editBudget")}
        onEdit={onEdit}
      />
      <div className="mt-1.5 text-[12px] font-medium text-muted">
        {t("trackingMonth", { month: monthLabel })}
      </div>

      <div className={compact ? "mt-4" : "mt-5"}>
        <div className="flex items-center justify-between text-[12px] font-medium text-muted">
          <span>{t("allocated")}</span>
          <span className={view.overAllocated ? "text-primary" : "text-green"}>
            {money(view.allocatedCents)}
          </span>
        </div>
        <ProgressBar
          percent={view.allocationPercent}
          color={view.overAllocated ? "var(--primary)" : "var(--pos)"}
          height={barHeight}
          className="mt-2"
        />
      </div>

      <div className={compact ? "mt-3.5" : "mt-4"}>
        <div className="flex items-center justify-between text-[12px] font-medium text-muted">
          <span>{t("spentThisMonth")}</span>
          <span className={view.overSpent ? "text-primary" : "text-ink"}>
            {money(view.spentCents)}
          </span>
        </div>
        <ProgressBar
          percent={view.spendPercent}
          color="var(--pos)"
          height={barHeight}
          className="mt-2"
        />
      </div>

      <div
        className={`grid grid-cols-2 gap-3 border-t border-edge pt-4 ${compact ? "mt-4" : "mt-5"}`}
      >
        <SummaryStat
          compact={compact}
          label={t("unallocated")}
          value={money(Math.abs(view.leftToAllocateCents))}
          over={view.overAllocated}
        />
        <SummaryStat
          compact={compact}
          label={t("availableToSpend")}
          value={money(Math.abs(view.leftToSpendCents))}
          over={view.overSpent}
        />
      </div>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  over,
  compact,
}: {
  label: string;
  value: string;
  over: boolean;
  compact: boolean;
}) {
  const t = useTranslations("budget");
  return (
    <div className={compact ? "rounded-[12px] bg-card/55 px-3 py-2.5" : ""}>
      <div
        className={`font-semibold uppercase tracking-[.05em] text-muted ${compact ? "text-[10.5px]" : "text-[11px]"}`}
      >
        {label}
      </div>
      <div
        className={`mt-1 font-bold tracking-[-0.02em] tabular-nums ${compact ? "text-[20px]" : "text-[24px]"} ${
          over ? "text-primary" : "text-green"
        }`}
      >
        {value}
      </div>
      <div className={`mt-0.5 font-medium text-muted ${compact ? "text-[11px]" : "text-[12px]"}`}>
        {over ? t("over") : t("left")}
      </div>
    </div>
  );
}
