import type { BudgetCategoryRow } from "./budget-view";

interface FamilyMember {
  id: string;
  parentId?: string | null;
}

/** The parent whose budget pays for this category, or null when it stands alone.
 *  A parent's amount covers every subcategory without an amount of its own. Called
 *  by the view-models, whose rows carry `coveredBy`, and by the editor for its draft. */
export function coveringParent<T extends FamilyMember>(
  category: T,
  categories: readonly T[],
  cents: Record<string, number>,
): T | null {
  if (!category.parentId || (cents[category.id] ?? 0) > 0) return null;
  const parent = categories.find((candidate) => candidate.id === category.parentId);
  return parent && (cents[parent.id] ?? 0) > 0 ? parent : null;
}

export function spentPercent(spentCents: number, budgetCents: number): number {
  if (budgetCents <= 0) return spentCents > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((spentCents / budgetCents) * 100)));
}

/** over above 100%, near from 75%. Without a budget there is nothing to be over. */
export function rowStatus(budgetCents: number, spentCents: number): BudgetCategoryRow["status"] {
  if (budgetCents <= 0) return spentCents === 0 ? "unused" : "unbudgeted";
  if (spentCents > budgetCents) return "over";
  return spentCents * 4 >= budgetCents * 3 ? "near" : "ok";
}

/** What to save for a row whose Planned figure was changed to `plannedCents`. A family's
 *  figure is its total, so the parent takes what its subcategories leave. Null when they
 *  already use more than that. */
export function ownAmount(
  row: Pick<BudgetCategoryRow, "childrenCents">,
  plannedCents: number,
): number | null {
  const own = plannedCents - (row.childrenCents ?? 0);
  return own < 0 ? null : own;
}

/** A parent and its subcategories as one row. Amounts are additive, so a
 *  subcategory's own amount adds to the parent's. Only a parent with an amount can
 *  be over: otherwise some of the spending was never planned for. */
export function familyRow(
  parent: BudgetCategoryRow,
  children: readonly BudgetCategoryRow[],
): BudgetCategoryRow {
  const members = [parent, ...children];
  const budgetCents = members.reduce((sum, row) => sum + row.budgetCents, 0);
  const spentCents = members.reduce((sum, row) => sum + row.spentCents, 0);
  return {
    ...parent,
    ...(parent.canBudget !== false && { childrenCents: budgetCents - parent.budgetCents }),
    budgetCents,
    spentCents,
    remainingCents: budgetCents - spentCents,
    progressPercent: spentPercent(spentCents, budgetCents),
    status: parent.budgetCents > 0 ? rowStatus(budgetCents, spentCents) : "unbudgeted",
    // One "Set budget" for the family, only while nobody in it has an amount.
    canBudget: budgetCents <= 0 && parent.canBudget !== false,
  };
}
