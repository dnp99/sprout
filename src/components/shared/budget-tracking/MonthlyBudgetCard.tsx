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
  // Unspent Fixed budget is still "left", but it is spoken for.
  const freeCents = view.leftToSpendCents - (view.setAsideCents ?? 0);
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
            className="mt-4 action-button min-h-11 w-full rounded-[12px] bg-primary px-4 text-body font-semibold text-onprimary"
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
        amountCents={Math.abs(view.leftToSpendCents)}
        label={view.overSpent ? t("overThisMonth") : t("leftThisMonth")}
        over={view.overSpent}
        editLabel={t("editBudget")}
        onEdit={onEdit}
      />
      <div className="mt-1.5 text-[12px] font-medium text-muted">
        {t("ofMonthlyBudget", { amount: money(view.budgetCents), month: monthLabel })}
      </div>

      {view.setAsideCents !== undefined && (
        <dl className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-muted">
          <div className="flex items-baseline justify-between gap-3">
            <dt>{t("setAsideFixed")}</dt>
            <dd className="font-semibold tabular-nums text-ink">{money(view.setAsideCents)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>{t("freeToUse")}</dt>
            <dd
              className={`text-[16px] font-bold tabular-nums ${freeCents < 0 ? "budget-over" : "text-green"}`}
            >
              {freeCents < 0 ? t("overBy", { amount: money(-freeCents) }) : money(freeCents)}
            </dd>
          </div>
        </dl>
      )}

      <Meter
        className="mt-4 border-t border-edge pt-4"
        label={t("spentThisMonth")}
        value={money(view.spentCents)}
        percent={view.spendPercent}
        over={view.overSpent}
        height={barHeight}
      />
      <Meter
        className="mt-3.5"
        label={t("allocated")}
        value={money(view.allocatedCents)}
        percent={view.allocationPercent}
        over={view.overAllocated}
        height={barHeight}
      />
      <p
        className={`mt-1.5 text-[12px] font-medium ${view.overAllocated ? "budget-over" : "text-muted"}`}
      >
        {view.overAllocated
          ? t("overBy", { amount: money(-view.leftToAllocateCents) })
          : t("unallocatedAmount", { amount: money(view.leftToAllocateCents) })}
      </p>
    </div>
  );
}

function Meter({
  label,
  value,
  percent,
  over,
  height,
  className,
}: {
  label: string;
  value: string;
  percent: number;
  over: boolean;
  height: number;
  className: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-[12px] font-medium text-muted">
        <span>{label}</span>
        <span className={over ? "budget-over" : "text-ink"}>{value}</span>
      </div>
      <ProgressBar
        percent={percent}
        color={over ? "var(--danger)" : "var(--pos)"}
        height={height}
        className="mt-2"
      />
    </div>
  );
}
