"use client";

import { ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  displayOrder,
  familyOverCount,
  keepOrder,
  organizeBudgetRows,
} from "@/lib/budget-organize";
import type { BudgetCategoryRow, BudgetGroup } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { BudgetColumnsHeading, BudgetColumnsRow } from "./BudgetColumns";
import type { FamilyDisclosure } from "./FamilyToggle";
import { BudgetLeft, BudgetRow } from "./BudgetRow";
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
      className="budget-unused-toggle flex min-h-11 w-full items-center justify-center gap-1.5 px-4 text-[12px] font-semibold text-muted hover:text-ink"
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

/** Rows with nothing planned or spent, behind their own Show / Hide row when `fold` is set. */
function UnusedRows({
  rows,
  fold,
  children,
}: {
  rows: BudgetCategoryRow[];
  fold: boolean;
  children: (row: BudgetCategoryRow) => ReactNode;
}) {
  const t = useTranslations("budget");
  const [shown, setShown] = useState(false);
  if (!rows.length) return null;
  return (
    <>
      {(!fold || shown) && rows.map(children)}
      {fold && (
        <div className="border-t border-edge">
          <UnusedToggle open={shown} onToggle={() => setShown(!shown)}>
            {shown ? t("hideUnused") : t("showUnused", { count: rows.length })}
          </UnusedToggle>
        </div>
      )}
    </>
  );
}

interface RowPlace {
  nested?: boolean;
  general?: boolean;
  /** Present on a parent whose subcategories can be hidden. */
  family?: FamilyDisclosure;
}

/** One collapsible section, or a group's whole list, which has no heading: a plain heading on the page, and its categories in one card
 *  below. The heading has the section's totals and over-budget count, so a closed section
 *  cannot hide a problem. */
export function BudgetSection({
  group,
  compact,
  hasBudget,
  open,
  onToggle,
  familyOpen,
  onToggleFamily,
  ...actions
}: BudgetRowActions & {
  group: BudgetGroup;
  compact: boolean;
  hasBudget: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  familyOpen: (id: string) => boolean;
  onToggleFamily: (id: string, open: boolean) => void;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  // Set by the first amount edited here; until then what needs attention comes first.
  const [order, setOrder] = useState<string[] | null>(null);
  const organized = useMemo(() => {
    const rows = organizeBudgetRows(group.rows, group.whole);
    return order ? keepOrder(rows, order) : rows;
  }, [group, order]);
  const { clusters, unused, overCount } = organized;
  const holdOrder = () => setOrder((current) => current ?? displayOrder(organized));
  const money = (cents: number) => formatMoney(cents, { locale });
  const planned = group.budgetCents > 0;
  const amounts = planned
    ? t("budgetAndSpent", { budget: money(group.budgetCents), spent: money(group.spentCents) })
    : t("spentAmount", { amount: money(group.spentCents) });
  // Every row keeps the chevron's space once one has it, so names line up.
  const gutter = clusters.some((cluster) => cluster.family);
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
        stacked={group.whole}
      />
    ) : (
      <BudgetColumnsRow
        key={item.categoryId}
        {...shared}
        onEdit={actions.onEdit}
        planning={actions.planning}
        onStartEdit={holdOrder}
      />
    );
  };
  const familySize = (id: string) =>
    group.rows.filter((item) => item.categoryId === id || item.parentId === id).length;
  // In a group's one list, a parent keeps its own unused subcategories: two parents can each
  // have a "Tickets". Only families with nothing in use fold away at the end.
  const unusedIn = (id: string) =>
    group.whole ? unused.filter((item) => item.categoryId === id || item.parentId === id) : [];
  const kept = new Set(
    clusters.flatMap(({ family }) => (family ? unusedIn(family.categoryId) : [])),
  );
  const loose = unused.filter((item) => !kept.has(item));
  // With nothing in use there is no list to shorten, so show the rows directly.
  const foldUnused = clusters.length > 0;

  return (
    <section>
      {!group.whole && !compact && (
        <BudgetColumnsHeading
          group={group}
          open={open}
          onToggle={() => onToggle(!open)}
          overLabel={
            hasBudget && overCount > 0 ? t("overBudgetCount", { count: overCount }) : undefined
          }
          pencil={!!actions.onEdit}
        />
      )}
      {!group.whole && compact && (
        <div className="flex items-center">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => onToggle(!open)}
            className="block min-w-0 flex-1 rounded-[8px] px-3.5 py-2 text-left"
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
                  <span className="min-w-0 text-[16px] font-bold text-ink">{group.label}</span>
                  <span className="flex-none pt-0.5 text-[12px] font-medium text-muted">
                    {planned && <BudgetLeft cents={group.remainingCents} />}
                  </span>
                </span>
                <span className="mt-1 block text-[11px] font-medium text-muted">
                  {t("categoryCount", { count: group.rowCount })} · {amounts}
                  {hasBudget && overCount > 0 && (
                    <>
                      {" · "}
                      <span className="font-semibold budget-over">
                        {t("overBudgetCount", { count: overCount })}
                      </span>
                    </>
                  )}
                </span>
              </span>
            </span>
          </button>
        </div>
      )}
      {open && (
        <div
          className={`budget-section-rows mt-1.5 overflow-hidden border border-edge bg-card ${compact ? "rounded-[12px]" : "rounded-[14px]"}`}
        >
          {clusters.map((cluster) => {
            const { family, rows } = cluster;
            if (!family) return rows.map((item) => row(item));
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
                    count: group.whole ? familySize(family.categoryId) : undefined,
                  },
                })}
                {shown && (
                  <div className="border-t border-edge">
                    {rows.map((item) =>
                      row(item, { nested: true, general: item.categoryId === family.categoryId }),
                    )}
                    <UnusedRows rows={unusedIn(family.categoryId)} fold={rows.length > 0}>
                      {(item) =>
                        row(item, { nested: true, general: item.categoryId === family.categoryId })
                      }
                    </UnusedRows>
                  </div>
                )}
              </div>
            );
          })}
          <UnusedRows rows={loose} fold={foldUnused}>
            {(item) =>
              row(item, {
                nested: group.whole && loose.some((other) => other.categoryId === item.parentId),
              })
            }
          </UnusedRows>
        </div>
      )}
    </section>
  );
}
