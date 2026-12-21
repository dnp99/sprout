"use client";

import { ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { organizeBudgetRows, sectionPercent } from "@/lib/budget-organize";
import type { BudgetCategoryRow, BudgetGroup } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { BudgetLeft, BudgetRow } from "./BudgetRow";

export interface BudgetRowActions {
  onOpen: (categoryId: string) => void;
  /** Adds a pencil to rows. */
  onEdit?: (categoryId: string) => void;
  /** Opens the budget editor at a category. Omit when read-only. */
  onSetBudget?: (categoryId: string) => void;
}

export function UnusedToggle({
  open,
  onToggle,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-h-11 w-full items-center justify-center gap-1.5 px-4 text-[12px] font-semibold text-muted hover:text-ink"
    >
      <ChevronRight
        size={14}
        strokeWidth={2}
        aria-hidden="true"
        className={open ? "rotate-90" : ""}
      />
      {children}
    </button>
  );
}

/** One collapsible section. Its header carries the section's own meter and
 *  over-budget count, so a closed section cannot hide a problem. */
export function BudgetSection({
  group,
  surface,
  compact,
  hasBudget,
  ...actions
}: BudgetRowActions & {
  group: BudgetGroup;
  surface: string;
  compact: boolean;
  hasBudget: boolean;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const [open, setOpen] = useState(!group.startCollapsed);
  const [showUnused, setShowUnused] = useState(false);
  const { clusters, unused, overCount } = useMemo(() => organizeBudgetRows(group.rows), [group]);
  const money = (cents: number) => formatMoney(cents, { locale });
  const planned = group.budgetCents > 0;
  const percent = sectionPercent(group);
  const amounts = (item: { budgetCents: number; spentCents: number }) =>
    item.budgetCents > 0
      ? t("budgetAndSpent", { budget: money(item.budgetCents), spent: money(item.spentCents) })
      : t("spentAmount", { amount: money(item.spentCents) });
  const row = (item: BudgetCategoryRow, name?: string) => (
    <BudgetRow
      key={item.categoryId}
      row={item}
      name={name}
      compact={compact}
      hasBudget={hasBudget}
      {...actions}
    />
  );
  // With nothing in use there is no list to shorten, so show the rows directly.
  const foldUnused = clusters.length > 0 && unused.length > 0;

  return (
    <section
      data-cozy-surface={surface}
      className={`overflow-hidden border border-edge ${compact ? "rounded-[12px]" : "rounded-[14px] bg-card"}`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`block w-full text-left ${compact ? "px-3.5 py-3.5" : "px-[18px] py-4"}`}
      >
        <span className={`flex items-start ${compact ? "gap-2.5" : "gap-3"}`}>
          <ChevronRight
            size={compact ? 15 : 16}
            strokeWidth={2.2}
            aria-hidden="true"
            className={`mt-0.5 flex-none text-muted ${open ? "rotate-90" : ""}`}
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-3">
              <span
                className={`text-ink ${compact ? "text-[13.5px] font-semibold" : "text-[15px] font-bold"}`}
              >
                {group.label}
              </span>
              <span className="flex-none pt-0.5 text-[12px] font-medium text-muted">
                {compact
                  ? planned && <BudgetLeft cents={group.remainingCents} />
                  : t("categoryCount", { count: group.rowCount })}
              </span>
            </span>
            <span
              className={`mt-1 block font-medium text-muted ${compact ? "text-[11px]" : "text-[12px]"}`}
            >
              {amounts(group)}
              {!compact && planned && (
                <>
                  {" · "}
                  <BudgetLeft cents={group.remainingCents} />
                </>
              )}
              {hasBudget && overCount > 0 && (
                <>
                  {" · "}
                  <span className="font-semibold budget-over">
                    {t("overBudgetCount", { count: overCount })}
                  </span>
                </>
              )}
            </span>
            {planned && (
              <ProgressBar
                percent={percent}
                color={
                  group.remainingCents < 0
                    ? "var(--danger)"
                    : percent >= 75
                      ? "var(--warning)"
                      : "var(--pos)"
                }
                height={compact ? 6 : 7}
                className="mt-2.5"
              />
            )}
          </span>
        </span>
      </button>
      {open && (
        <div className="border-t border-edge">
          {clusters.map(({ parent, rows, ...totals }) =>
            parent ? (
              <div
                key={parent.categoryId}
                role="group"
                aria-label={parent.name}
                className="border-t border-edge first:border-t-0"
              >
                <div
                  className={`flex items-baseline justify-between gap-4 pt-3 text-[12px] font-medium text-muted ${compact ? "px-3.5" : "px-[18px]"}`}
                >
                  <span className="font-semibold text-ink">{parent.name}</span>
                  <span className="text-right">{amounts(totals)}</span>
                </div>
                <div className={compact ? "pl-2" : "pl-3"}>
                  {rows.map((item) =>
                    row(
                      item,
                      item.categoryId === parent.categoryId
                        ? t("generalAmount", { name: item.name })
                        : undefined,
                    ),
                  )}
                </div>
              </div>
            ) : (
              row(rows[0])
            ),
          )}
          {(!foldUnused || showUnused) && unused.map((item) => row(item))}
          {foldUnused && (
            <div className="border-t border-edge">
              <UnusedToggle open={showUnused} onToggle={() => setShowUnused(!showUnused)}>
                {showUnused ? t("hideUnused") : t("showUnused", { count: unused.length })}
              </UnusedToggle>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
