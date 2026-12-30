import { coveringParent } from "@/lib/budget-family";
import { buildBudgetTree } from "@/lib/budget-plan/draft";
import {
  addBudgetRow,
  budgetRow,
  budgetTotals,
  emptyGroup,
  type BudgetGroup,
  type BudgetTotals,
} from "@/lib/budget-view";
import type { GroupSnapshot } from "./dto";

/** Row id for spending that belongs to no listed category. */
export const UNCATEGORIZED_ROW = "uncategorized";

export interface GroupBudgetView extends BudgetTotals {
  /** False until the month has a pool or any allocation. */
  hasBudget: boolean;
  groups: BudgetGroup[];
}

/** Every category a save must send, because it replaces the month's amounts. An archived
 *  category still counts while the month has money in it. */
export function savedAllocations(
  data: Pick<GroupSnapshot, "budget" | "categories">,
): Record<string, number> {
  const { allocations } = data.budget;
  return Object.fromEntries(
    data.categories
      .filter((c) => !c.archived || allocations[c.id])
      .map((c) => [c.id, allocations[c.id] ?? 0]),
  );
}

/** A group month in the shape the shared Budget page renders: one list, since group
 *  categories have no Fixed/Flexible setting. */
export function buildGroupBudgetView(
  data: Pick<GroupSnapshot, "budget" | "categories" | "summary">,
  labels: { uncategorized: string },
): GroupBudgetView {
  const { poolCents, allocations } = data.budget;
  const { categorySpending, spendingCents } = data.summary;
  // An archived category still belongs to a month that has money in it.
  const visible = data.categories.filter(
    (c) => !c.archived || allocations[c.id] || categorySpending[c.id],
  );
  const row = (category: (typeof visible)[number]) => ({
    ...budgetRow(
      category,
      allocations[category.id] ?? 0,
      categorySpending[category.id] ?? 0,
      coveringParent(category, visible, allocations)?.name,
    ),
    // The editor lists an archived category only while it has an allocation.
    canBudget: !category.archived || !!allocations[category.id],
  });

  const hasBudget = poolCents > 0 || Object.values(allocations).some((cents) => cents > 0);
  const all: BudgetGroup = { ...emptyGroup("all", ""), whole: true };
  for (const { root, children } of buildBudgetTree(visible, allocations)) {
    const rows = [root, ...children].map(row);
    // Without a plan, a family with no spending would say nothing at all.
    if (!hasBudget && rows.every((r) => !r.spentCents)) continue;
    for (const item of rows) addBudgetRow(all, item);
  }

  // Taken as the remainder so the rows always add up to the month's spending.
  const listed = visible.reduce((sum, c) => sum + (categorySpending[c.id] ?? 0), 0);
  if (spendingCents !== listed)
    addBudgetRow(all, {
      ...budgetRow(
        { id: UNCATEGORIZED_ROW, name: labels.uncategorized, emoji: "", color: "" },
        0,
        spendingCents - listed,
      ),
      canBudget: false,
    });
  return {
    ...budgetTotals(poolCents, allocations, spendingCents),
    hasBudget,
    groups: all.rowCount ? [all] : [],
  };
}
