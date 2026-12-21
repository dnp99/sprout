"use client";

import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { IconAction } from "@/components/ui/IconAction";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { BudgetCategoryRow } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";

const BAR = { over: "var(--danger)", near: "var(--warning)", ok: "var(--pos)" };

/** What is left, or how far over. Shared by rows, families and sections. */
export function BudgetLeft({ cents }: { cents: number }) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  return (
    <span className={`font-semibold ${cents < 0 ? "budget-over" : "text-green"}`}>
      {cents < 0
        ? t("overBy", { amount: formatMoney(-cents, { locale }) })
        : t("leftToAllocate", { amount: formatMoney(cents, { locale }) })}
    </span>
  );
}

/** One category. Without a budget it shows spending and a way to set one, never
 *  a meter or an "over" amount. */
export function BudgetRow({
  row,
  name = row.name,
  onOpen,
  onEdit,
  onSetBudget,
  compact,
  hasBudget,
}: {
  row: BudgetCategoryRow;
  name?: string;
  onOpen: (categoryId: string) => void;
  onEdit?: (categoryId: string) => void;
  onSetBudget?: (categoryId: string) => void;
  compact: boolean;
  /** False when the whole month has no plan. */
  hasBudget: boolean;
}) {
  const t = useTranslations("budget");
  const actions = useTranslations("groups");
  const locale = useStore((s) => s.locale);
  const money = (cents: number) => formatMoney(cents, { locale });
  const { status } = row;
  const planned = status === "over" || status === "near" || status === "ok";

  const amounts = planned
    ? t("budgetAndSpent", { budget: money(row.budgetCents), spent: money(row.spentCents) })
    : status === "unused"
      ? t("noBudget")
      : hasBudget
        ? `${t("spentAmount", { amount: money(row.spentCents) })} · ${t("noBudget")}`
        : t("spentAmount", { amount: money(row.spentCents) });

  return (
    <div
      className={`flex items-center border-t border-edge first:border-t-0 ${compact ? "gap-2 px-3.5" : "gap-3 px-[18px]"}`}
    >
      <button
        type="button"
        onClick={() => onOpen(row.categoryId)}
        className={`min-h-11 min-w-0 flex-1 text-left ${compact ? "py-3" : "py-[13px]"}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div
              className={`flex items-center gap-2 text-ink ${compact ? "text-[13px] font-semibold" : "text-[14px] font-bold"}`}
            >
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-[8px] bg-track">
                <EntitySymbol emoji={row.emoji} color={row.color} />
              </span>
              <span className="truncate">{name}</span>
            </div>
            {compact && <div className="mt-1 text-[11px] font-medium text-muted">{amounts}</div>}
          </div>
          <div className="flex-none pt-1 text-right text-[12px] font-medium text-muted">
            {!compact && amounts}
            {!compact && planned && " · "}
            {planned && <BudgetLeft cents={row.remainingCents} />}
          </div>
        </div>
        {planned && (
          <ProgressBar
            percent={row.progressPercent}
            color={BAR[status]}
            height={compact ? 6 : 7}
            className={compact ? "mt-2" : "mt-2.5"}
          />
        )}
      </button>
      {!planned && hasBudget && onSetBudget && row.canBudget !== false && (
        <button
          type="button"
          aria-label={t("setBudgetFor", { name })}
          onClick={() => onSetBudget(row.categoryId)}
          className="min-h-11 flex-none px-1 text-[12px] font-semibold text-ink underline decoration-1 underline-offset-4 hover:text-muted"
        >
          {t("setBudgetShort")}
        </button>
      )}
      {onEdit && (
        <IconAction
          action="edit"
          label={actions("editCategory")}
          onClick={() => onEdit(row.categoryId)}
          className="rounded-[8px] text-muted transition-colors hover:text-primary"
        />
      )}
    </div>
  );
}
