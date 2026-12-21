"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { IconAction } from "@/components/ui/IconAction";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cozyBudgetSurface } from "@/lib/appearance/workspace";
import type { BudgetCategoryRow, BudgetGroup } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";

/** Collapsible planned/spent/left rows, shared by Personal and Group. `compact`
 *  is the phone density. */
export function BudgetSections({
  groups,
  onOpen,
  onEdit,
  compact = false,
  hasBudget = true,
}: {
  groups: BudgetGroup[];
  onOpen: (categoryId: string) => void;
  /** Adds a pencil to desktop rows. */
  onEdit?: (categoryId: string) => void;
  compact?: boolean;
  /** False shows spending only: "over" means nothing before a budget exists. */
  hasBudget?: boolean;
}) {
  const t = useTranslations("budget");
  const actions = useTranslations("groups");
  const locale = useStore((s) => s.locale);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const money = (cents: number) => formatMoney(cents, { locale });

  const planned = (item: { budgetCents: number; spentCents: number }) =>
    hasBudget
      ? t("budgetAndSpent", { budget: money(item.budgetCents), spent: money(item.spentCents) })
      : t("spentAmount", { amount: money(item.spentCents) });
  const left = (cents: number) =>
    hasBudget ? (
      <span className={`font-semibold ${cents < 0 ? "text-primary" : "text-green"}`}>
        {cents < 0
          ? t("overBy", { amount: money(-cents) })
          : t("leftToAllocate", { amount: money(cents) })}
      </span>
    ) : null;

  function row(item: BudgetCategoryRow) {
    const identity = (
      <div
        className={`flex items-center gap-2 text-ink ${compact ? "text-[13px] font-semibold" : "text-[14px] font-bold"}`}
      >
        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-[8px] bg-track">
          <EntitySymbol emoji={item.emoji} color={item.color} />
        </span>
        <span className="truncate">{item.name}</span>
      </div>
    );
    const progress = hasBudget && (
      <ProgressBar
        percent={item.progressPercent}
        color={
          item.progressPercent >= 100
            ? "var(--danger)"
            : item.progressPercent >= 75
              ? "var(--warning)"
              : "var(--pos)"
        }
        height={compact ? 6 : 7}
        className={compact ? "" : "mt-2.5"}
      />
    );
    if (compact)
      return (
        <button
          key={item.categoryId}
          type="button"
          onClick={() => onOpen(item.categoryId)}
          className="flex w-full flex-col gap-2 border-t border-edge px-3.5 py-3 text-left first:border-t-0"
        >
          <div className="flex w-full items-start justify-between gap-4">
            <div className="min-w-0">
              {identity}
              <div className="mt-1 text-[11px] font-medium text-muted">{planned(item)}</div>
            </div>
            <div className="flex-none pt-0.5 text-[12px]">{left(item.remainingCents)}</div>
          </div>
          {progress && <div className="w-full">{progress}</div>}
        </button>
      );
    return (
      <div
        key={item.categoryId}
        className="flex items-start gap-4 border-t border-edge px-[18px] py-[15px] first:border-t-0"
      >
        <button
          type="button"
          onClick={() => onOpen(item.categoryId)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">{identity}</div>
            <div className="flex-none pt-0.5 text-right text-[12px] font-medium text-muted">
              {planned(item)}
              {hasBudget && " · "}
              {left(item.remainingCents)}
            </div>
          </div>
          {progress}
        </button>
        {onEdit && (
          <IconAction
            action="edit"
            label={actions("editCategory")}
            onClick={() => onEdit(item.categoryId)}
            className="rounded-[8px] text-muted transition-colors hover:text-primary"
          />
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? "gap-2.5" : "gap-3"}`}>
      {groups.map((group) => {
        const open = toggled[group.id] ?? !group.startCollapsed;
        return (
          <section
            key={group.id}
            data-cozy-surface={cozyBudgetSurface(groups, group.id)}
            className={`overflow-hidden border border-edge ${compact ? "rounded-[12px]" : "rounded-[14px] bg-card"}`}
          >
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setToggled((prev) => ({ ...prev, [group.id]: !open }))}
              className={`flex w-full items-start justify-between text-left ${compact ? "gap-3 px-3.5 py-3.5" : "gap-4 px-[18px] py-4"}`}
            >
              <div className={`flex items-start ${compact ? "gap-2.5" : "gap-3"}`}>
                <ChevronRight
                  size={compact ? 15 : 16}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className={`mt-0.5 flex-none text-muted ${open ? "rotate-90" : ""}`}
                />
                <div>
                  <div
                    className={`text-ink ${compact ? "text-[13.5px] font-semibold" : "text-[15px] font-bold"}`}
                  >
                    {group.label}
                  </div>
                  <div
                    className={`mt-1 font-medium text-muted ${compact ? "text-[11px]" : "text-[12px]"}`}
                  >
                    {planned(group)}
                    {!compact && hasBudget && " · "}
                    {!compact && left(group.remainingCents)}
                  </div>
                </div>
              </div>
              <div className="flex-none pt-0.5 text-[12px] font-medium text-muted">
                {compact
                  ? left(group.remainingCents)
                  : t("categoryCount", { count: group.rowCount })}
              </div>
            </button>
            {open && <div className="border-t border-edge">{group.rows.map(row)}</div>}
          </section>
        );
      })}
    </div>
  );
}
