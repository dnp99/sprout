import { familyRow } from "./budget-family";
import { buildBudgetTree } from "./budget-plan/draft";
import type { BudgetCategoryRow, BudgetGroup, BudgetRowStatus } from "./budget-view";

/** One category family, or a single row when `family` is null. */
export interface BudgetCluster {
  /** The parent with its whole family's amounts, shown as the heading. */
  family: BudgetCategoryRow | null;
  rows: BudgetCategoryRow[];
}

export interface OrganizedRows {
  clusters: BudgetCluster[];
  /** Nothing planned or spent; folded behind a "Show unused" control. */
  unused: BudgetCategoryRow[];
  overCount: number;
}

const RANK: Record<BudgetRowStatus, number> = {
  over: 0,
  near: 1,
  unbudgeted: 2,
  ok: 3,
  covered: 3,
  unused: 4,
};
const urgency = ({ family, rows }: BudgetCluster) =>
  Math.min(...[...(family ? [family] : []), ...rows].map((row) => RANK[row.status]));

/** Order rows so what needs attention comes first, keeping families together.
 *  Ties keep the ledger's own order (sort is stable). `familyId` names the parent
 *  when the whole section is one family (groups), whose heading is the section's. */
export function organizeBudgetRows(rows: BudgetCategoryRow[], familyId?: string): OrganizedRows {
  const nodes = buildBudgetTree(
    rows.map((row) => ({ id: row.categoryId, parentId: row.parentId, row })),
    {},
  );
  const folded = new Set(rows.filter((row) => row.status === "unused"));
  let overCount = 0;
  const clusters = nodes.flatMap(({ root: { row: root }, children }): BudgetCluster[] => {
    const all = children.map((child) => child.row);
    const active = all.filter((row) => row.status !== "unused");
    const section = root.categoryId === familyId;
    const used = root.status !== "unused";
    const family =
      section || (active.length > 0 && (used || active.length > 1)) ? familyRow(root, all) : null;
    if (!family) {
      const single = used ? [root] : active;
      overCount += single.filter((row) => row.status === "over").length;
      return single.length ? [{ family, rows: single }] : [];
    }
    // The heading stands for a parent nothing was filed under, and carries the
    // only "Set budget" when nobody in the family has an amount.
    if (family.canBudget) folded.delete(root);
    const quiet = family.canBudget ? { canBudget: false } : {};
    const members = [
      ...(root.spentCents !== 0
        ? [{ ...root, status: root.budgetCents > 0 ? ("covered" as const) : root.status, ...quiet }]
        : []),
      ...active.map((row) => ({ ...row, ...quiet })),
    ].sort((a, b) => RANK[a.status] - RANK[b.status]);
    // One problem counts once: the family, or the subcategories when it is fine.
    // A group's section heading already says that it is over.
    overCount +=
      family.status === "over"
        ? section
          ? 0
          : 1
        : members.filter((row) => row.status === "over").length;
    return [{ family, rows: members }];
  });
  return {
    clusters: clusters.sort((a, b) => urgency(a) - urgency(b)),
    unused: rows.filter((row) => folded.has(row)),
    overCount,
  };
}

/** Every category in display order, to hand back to `keepOrder`. */
export function displayOrder({ clusters, unused }: OrganizedRows): string[] {
  return [
    ...clusters.flatMap(({ family, rows }) => [...(family ? [family] : []), ...rows]),
    ...unused,
  ].map((row) => row.categoryId);
}

/** Hold rows where they were, so a changed amount never moves a row being worked on.
 *  A row that was not in the list yet goes last. */
export function keepOrder(organized: OrganizedRows, order: readonly string[]): OrganizedRows {
  const place = (row: BudgetCategoryRow) => {
    const index = order.indexOf(row.categoryId);
    return index < 0 ? order.length : index;
  };
  const first = ({ family, rows }: BudgetCluster) =>
    Math.min(...[...(family ? [family] : []), ...rows].map(place));
  return {
    ...organized,
    clusters: organized.clusters
      .map((cluster) => ({
        ...cluster,
        rows: [...cluster.rows].sort((a, b) => place(a) - place(b)),
      }))
      .sort((a, b) => first(a) - first(b)),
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

/** Which sections start open: single categories and Fixed, whose families start closed.
 *  Flexible opens too when there is no Fixed, or the page would list nothing. */
export function startsOpen(group: BudgetGroup, groups: readonly BudgetGroup[]): boolean {
  if (group.startCollapsed || group.familyId) return false;
  return group.id !== "flexible" || !groups.some((other) => other.id === "fixed");
}

/** Subcategories over their own amount. A closed family says so on its heading. */
export function familyOverCount({ family, rows }: BudgetCluster): number {
  return family && family.status !== "over"
    ? rows.filter((row) => row.status === "over").length
    : 0;
}

/** Bar percent for a whole section. */
export function sectionPercent(group: Pick<BudgetGroup, "budgetCents" | "spentCents">): number {
  if (group.budgetCents <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((group.spentCents / group.budgetCents) * 100)));
}
