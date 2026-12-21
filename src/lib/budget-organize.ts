import { buildBudgetTree } from "./budget-plan/draft";
import type { BudgetCategoryRow, BudgetGroup, BudgetRowStatus } from "./budget-view";

/** Rows of one category family, or a single row when `parent` is null. */
export interface BudgetCluster {
  parent: BudgetCategoryRow | null;
  rows: BudgetCategoryRow[];
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
}

export interface OrganizedRows {
  clusters: BudgetCluster[];
  /** Nothing planned or spent; folded behind a "Show unused" control. */
  unused: BudgetCategoryRow[];
  overCount: number;
}

const RANK: Record<BudgetRowStatus, number> = { over: 0, near: 1, unbudgeted: 2, ok: 3, unused: 4 };
const urgency = (rows: BudgetCategoryRow[]) => Math.min(...rows.map((row) => RANK[row.status]));

/** Order rows so what needs attention comes first, keeping families together.
 *  Ties keep the ledger's own order (sort is stable). A family gets a heading
 *  only when two or more of its rows are in use. */
export function organizeBudgetRows(rows: BudgetCategoryRow[]): OrganizedRows {
  const nodes = buildBudgetTree(
    rows.map((row) => ({ id: row.categoryId, parentId: row.parentId, row })),
    {},
  );
  const clusters = nodes.flatMap(({ root, children }): BudgetCluster[] => {
    const used = [root, ...children].map((n) => n.row).filter((row) => row.status !== "unused");
    if (!used.length) return [];
    const sum = (key: "budgetCents" | "spentCents" | "remainingCents") =>
      used.reduce((total, row) => total + row[key], 0);
    return [
      {
        parent: used.length > 1 ? root.row : null,
        rows: used.sort((a, b) => RANK[a.status] - RANK[b.status]),
        budgetCents: sum("budgetCents"),
        spentCents: sum("spentCents"),
        remainingCents: sum("remainingCents"),
      },
    ];
  });
  return {
    clusters: clusters.sort((a, b) => urgency(a.rows) - urgency(b.rows)),
    unused: rows.filter((row) => row.status === "unused"),
    overCount: rows.filter((row) => row.status === "over").length,
  };
}

/** Split off sections with nothing in use. If none is in use, all stay visible:
 *  a brand-new plan must not look empty. */
export function organizeSections(groups: BudgetGroup[]): {
  used: BudgetGroup[];
  unused: BudgetGroup[];
} {
  const used = groups.filter((group) => !group.startCollapsed);
  return used.length
    ? { used, unused: groups.filter((group) => group.startCollapsed) }
    : { used: groups, unused: [] };
}

/** Bar percent for a whole section. */
export function sectionPercent(group: Pick<BudgetGroup, "budgetCents" | "spentCents">): number {
  if (group.budgetCents <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((group.spentCents / group.budgetCents) * 100)));
}
