"use client";

import { ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  displayOrder,
  familyOverCount,
  keepOrder,
  organizeBudgetRows,
  sectionPercent,
  type BudgetCluster,
} from "@/lib/budget-organize";
import type { BudgetCategoryRow, BudgetGroup } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { BudgetColumnsHeading, BudgetColumnsRow } from "./BudgetColumns";
import type { FamilyDisclosure } from "./FamilyToggle";
import { BudgetLeft, BudgetRow, SetBudgetLink } from "./BudgetRow";
import type { BudgetPlanning } from "./usePlannedAmount";

export interface BudgetRowActions {
  /** `general` is a parent's "(general)" row: its own spending, not its family's. */
  onOpen: (categoryId: string, general?: boolean) => void;
  /** Adds a pencil to desktop rows. */
  onEdit?: (categoryId: string) => void;
  /** Phones: opens the budget editor at a category. Omit when read-only. */
  onSetBudget?: (categoryId: string) => void;
  /** Desktop: edits planned amounts in place. Omit when read-only. */
  planning?: BudgetPlanning;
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

interface RowPlace {
  nested?: boolean;
  general?: boolean;
  /** Present on a parent whose subcategories can be hidden. */
  family?: FamilyDisclosure;
}

/** One collapsible section. Its header carries the section's own meter and
 *  over-budget count, so a closed section cannot hide a problem. */
export function BudgetSection({
  group,
  surface,
  compact,
  hasBudget,
  open,
  onToggle,
  familyOpen,
  onToggleFamily,
  ...actions
}: BudgetRowActions & {
  group: BudgetGroup;
  surface: string;
  compact: boolean;
  hasBudget: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  familyOpen: (id: string) => boolean;
  onToggleFamily: (id: string, open: boolean) => void;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const [showUnused, setShowUnused] = useState(false);
  // Set by the first amount edited here; until then what needs attention comes first.
  const [order, setOrder] = useState<string[] | null>(null);
  const organized = useMemo(() => {
    const rows = organizeBudgetRows(group.rows, group.familyId);
    return order ? keepOrder(rows, order) : rows;
  }, [group, order]);
  const { clusters, unused, overCount } = organized;
  const holdOrder = () => setOrder((current) => current ?? displayOrder(organized));
  const money = (cents: number) => formatMoney(cents, { locale });
  const planned = group.budgetCents > 0;
  const percent = sectionPercent(group);
  const amounts = planned
    ? t("budgetAndSpent", { budget: money(group.budgetCents), spent: money(group.spentCents) })
    : t("spentAmount", { amount: money(group.spentCents) });
  // In a group the section heading is the family's, so it carries its link.
  const sectionFamily = clusters.find(
    (cluster) => cluster.family?.categoryId === group.familyId,
  )?.family;
  const meterColor =
    group.remainingCents < 0 ? "var(--danger)" : percent >= 75 ? "var(--warning)" : "var(--pos)";
  const isFamily = ({ family }: BudgetCluster) => !!family && family.categoryId !== group.familyId;
  // Every row keeps the chevron's space once one has it, so names line up.
  const gutter = clusters.some(isFamily);
  const row = (
    item: BudgetCategoryRow,
    { nested = false, general = false, family }: RowPlace = {},
  ) => {
    const shared = {
      row: item,
      name: general ? t("generalAmount", { name: item.name }) : undefined,
      nested,
      general,
      gutter,
      family,
      onOpen: actions.onOpen,
    };
    return compact ? (
      <BudgetRow
        key={item.categoryId}
        {...shared}
        hasBudget={hasBudget}
        onSetBudget={actions.onSetBudget}
      />
    ) : (
      <BudgetColumnsRow
        key={item.categoryId}
        {...shared}
        // A group section's own family is edited on the section heading.
        general={general || item.categoryId === group.familyId}
        onEdit={actions.onEdit}
        planning={actions.planning}
        onStartEdit={holdOrder}
      />
    );
  };
  // With nothing in use there is no list to shorten, so show the rows directly.
  const foldUnused = clusters.length > 0 && unused.length > 0;

  return (
    <section
      data-cozy-surface={surface}
      className={`overflow-hidden border border-edge ${compact ? "rounded-[12px]" : "rounded-[14px] bg-card"}`}
    >
      {!compact && (
        <BudgetColumnsHeading
          group={group}
          family={sectionFamily}
          open={open}
          onToggle={() => onToggle(!open)}
          percent={percent}
          color={meterColor}
          overLabel={
            hasBudget && overCount > 0 ? t("overBudgetCount", { count: overCount }) : undefined
          }
          planning={actions.planning}
          onStartEdit={holdOrder}
          pencil={!!actions.onEdit}
        />
      )}
      {compact && (
        <div className="budget-section-head flex items-center">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => onToggle(!open)}
            className="block min-w-0 flex-1 px-3.5 py-3.5 text-left"
          >
            <span className="flex items-start gap-2.5">
              <ChevronRight
                size={15}
                strokeWidth={2.2}
                aria-hidden="true"
                className={`mt-0.5 flex-none text-muted ${open ? "rotate-90" : ""}`}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-[15px] font-bold text-ink">
                    {group.label}{" "}
                    <span className="whitespace-nowrap pl-1 text-[11px] font-medium text-muted">
                      {t("categoryCount", { count: group.rowCount })}
                    </span>
                  </span>
                  <span className="flex-none pt-0.5 text-[12px] font-medium text-muted">
                    {planned && <BudgetLeft cents={group.remainingCents} />}
                  </span>
                </span>
                <span className="mt-1 block text-[11px] font-medium text-muted">
                  {amounts}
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
                  <ProgressBar percent={percent} color={meterColor} height={6} className="mt-2.5" />
                )}
              </span>
            </span>
          </button>
          {hasBudget && sectionFamily?.canBudget && actions.onSetBudget && (
            <span className="pr-3.5">
              <SetBudgetLink
                name={group.label}
                onClick={() => actions.onSetBudget?.(sectionFamily.categoryId)}
              />
            </span>
          )}
        </div>
      )}
      {open && (
        <div className="budget-section-rows">
          {clusters.map((cluster) => {
            const { family, rows } = cluster;
            if (!family || !isFamily(cluster)) return rows.map((item) => row(item));
            const shown = familyOpen(family.categoryId);
            return (
              <div
                key={family.categoryId}
                role="group"
                aria-label={family.name}
                className="border-t border-edge first:border-t-0"
              >
                {row(family, {
                  family: {
                    open: shown,
                    onToggle: () => onToggleFamily(family.categoryId, !shown),
                    overCount: hasBudget ? familyOverCount(cluster) : 0,
                  },
                })}
                {shown && (
                  <div className={`budget-subcategories ${compact ? "ml-5" : "ml-[29px]"}`}>
                    {rows.map((item) =>
                      row(item, { nested: true, general: item.categoryId === family.categoryId }),
                    )}
                  </div>
                )}
              </div>
            );
          })}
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
