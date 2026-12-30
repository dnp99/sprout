import { allocation } from "./budget";
import { coveringParent, familyRow, rowStatus, spentPercent } from "./budget-family";
import { categorySpentForMonth, monthKeyLabel, monthTotals } from "./trends";
import type { BudgetGroupPreference, Category, RecurringItem, Transaction } from "./types";

export type BudgetGroupId = "fixed" | "flexible";

/** `unbudgeted` is spending without a plan: there is nothing to be over.
 *  `covered` is spending that counts toward the parent's budget. */
export type BudgetRowStatus = "over" | "near" | "ok" | "unbudgeted" | "covered" | "unused";

export interface BudgetCategoryRow {
  categoryId: string;
  /** Set when the section should nest the row under its parent. */
  parentId?: string | null;
  /** The parent whose budget pays for this subcategory (budget-family.ts). */
  coveredBy?: string;
  name: string;
  emoji: string;
  color: string;
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
  progressPercent: number;
  status: BudgetRowStatus;
  /** On a family heading: its subcategories' own amounts, inside `budgetCents`. Absent
   *  when the parent itself cannot have a budget. */
  childrenCents?: number;
  /** False when no budget can be set here (uncategorized or archived). */
  canBudget?: boolean;
}

/** One section of the Budget page: Fixed/Flexible in Personal, a parent
 *  category in a group. */
export interface BudgetGroup {
  id: string;
  label: string;
  /** The page's only list (groups): it has no heading, and every parent keeps its own row. */
  whole?: boolean;
  /** Nothing planned or spent, so the section can start folded. */
  startCollapsed?: boolean;
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
  rowCount: number;
  rows: BudgetCategoryRow[];
}

/** The figures on the Monthly budget card, identical in both ledgers. */
export interface BudgetTotals {
  budgetCents: number;
  allocatedCents: number;
  leftToAllocateCents: number;
  spentCents: number;
  leftToSpendCents: number;
  allocationPercent: number;
  spendPercent: number;
  overAllocated: boolean;
  overSpent: boolean;
  /** Unspent Fixed budget still inside "left". Absent where categories have no
   *  Fixed setting (groups) or nothing is planned as Fixed. */
  setAsideCents?: number;
}

export interface BudgetTrackingView extends BudgetTotals {
  monthKey: string;
  monthLabel: string;
  groups: BudgetGroup[];
}

const FIXED_FALLBACK_LABELS = ["bills", "rent", "mortgage", "utilities", "insurance"];

/** Whether a category counts as "Fixed" spend. An explicit user preference wins;
 *  legacy categories without one keep their recurring/name inference. Exported so
 *  the cash-flow Group breakdown stays aligned with the Budget screen. */
export function isFixedCategory(
  category: { id: string | null; name: string; budgetGroup?: BudgetGroupPreference | null },
  recurring: RecurringItem[],
): boolean {
  if (category.budgetGroup) return category.budgetGroup === "fixed";
  if (recurring.some((item) => !item.paused && !item.isIncome && item.categoryId === category.id)) {
    return true;
  }

  const normalized = category.name.toLowerCase();
  return FIXED_FALLBACK_LABELS.some((token) => normalized.includes(token));
}

export function budgetTotals(
  budgetCents: number,
  allocations: Record<string, number>,
  spentCents: number,
): BudgetTotals {
  const { allocated, remaining, percent, over } = allocation(allocations, budgetCents);
  return {
    budgetCents,
    allocatedCents: allocated,
    leftToAllocateCents: remaining,
    spentCents,
    leftToSpendCents: budgetCents - spentCents,
    allocationPercent: percent,
    spendPercent: spentPercent(spentCents, budgetCents),
    overAllocated: over,
    overSpent: spentCents > budgetCents,
  };
}

export function budgetRow(
  category: {
    id: string;
    name: string;
    emoji: string;
    color: string;
    parentId?: string | null;
  },
  budgetCents: number,
  spentCents: number,
  coveredBy?: string,
): BudgetCategoryRow {
  const status = rowStatus(budgetCents, spentCents);
  return {
    categoryId: category.id,
    parentId: category.parentId,
    coveredBy,
    name: category.name,
    emoji: category.emoji,
    color: category.color,
    budgetCents,
    spentCents,
    remainingCents: budgetCents - spentCents,
    progressPercent: spentPercent(spentCents, budgetCents),
    status: coveredBy && status === "unbudgeted" ? "covered" : status,
  };
}

/** One category for its own page, with the figures its Budget row shows that month. A parent
 *  stands for its whole family, unless `own` asks for its "(general)" row: only what
 *  was filed on the parent itself. */
export function categoryPageRow(
  category: Category,
  {
    categories,
    budgets,
    transactions,
    monthKey,
    own = false,
  }: {
    categories: Category[];
    budgets: Record<string, number>;
    transactions: Transaction[];
    monthKey: string;
    own?: boolean;
  },
): BudgetCategoryRow {
  const spent = categorySpentForMonth(transactions, monthKey);
  const rowOf = (c: Category) =>
    budgetRow(
      c,
      budgets[c.id] ?? 0,
      spent.get(c.id) ?? 0,
      coveringParent(c, categories, budgets)?.name,
    );
  const row = rowOf(category);
  if (own) return row.budgetCents > 0 ? { ...row, status: "covered", coveredBy: row.name } : row;
  const children = categories.filter((c) => c.parentId === category.id);
  return children.length ? familyRow(row, children.map(rowOf)) : row;
}

/** Add a row and keep the section's totals equal to the sum of its rows. */
export function addBudgetRow(group: BudgetGroup, row: BudgetCategoryRow) {
  group.rows.push(row);
  group.budgetCents += row.budgetCents;
  group.spentCents += row.spentCents;
  group.remainingCents += row.remainingCents;
  group.rowCount += 1;
}

export function emptyGroup(id: string, label: string): BudgetGroup {
  return {
    id,
    label,
    budgetCents: 0,
    spentCents: 0,
    remainingCents: 0,
    rowCount: 0,
    rows: [],
  };
}

/** Build the shared month-aware budget view model once so web + mobile render
 *  the same summary, grouping, and row math. Explicit category preferences win;
 *  older categories retain the recurring/name fallback until they are edited. */
export function buildBudgetTrackingView(args: {
  totalBudgetCents: number;
  budgets: Record<string, number>;
  categories: Category[];
  recurring: RecurringItem[];
  transactions: Transaction[];
  monthKey: string;
  labels: Record<BudgetGroupId, string>;
}): BudgetTrackingView {
  const { totalBudgetCents, budgets, categories, recurring, transactions, monthKey, labels } = args;
  const { spentCents } = monthTotals(transactions, monthKey);
  const spentByCategory = categorySpentForMonth(transactions, monthKey);

  const fixed = emptyGroup("fixed", labels.fixed);
  const flexible = emptyGroup("flexible", labels.flexible);

  for (const category of categories) {
    // Covered spending sits in the parent's section, beside the money that pays for it.
    const payer = coveringParent(category, categories, budgets);
    addBudgetRow(
      isFixedCategory(payer ?? category, recurring) ? fixed : flexible,
      budgetRow(
        category,
        budgets[category.id] ?? 0,
        spentByCategory.get(category.id) ?? 0,
        payer?.name,
      ),
    );
  }

  return {
    monthKey,
    monthLabel: monthKeyLabel(monthKey),
    ...budgetTotals(totalBudgetCents, budgets, spentCents),
    setAsideCents: fixed.budgetCents > 0 ? Math.max(0, fixed.remainingCents) : undefined,
    groups: [fixed, flexible].filter((group) => group.rowCount > 0),
  };
}
