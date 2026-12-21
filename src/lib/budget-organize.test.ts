import { expect, it } from "vitest";
import { organizeBudgetRows, organizeSections, sectionPercent } from "./budget-organize";
import { addBudgetRow, budgetRow, emptyGroup } from "./budget-view";

const row = (id: string, budget: number, spent: number, parentId: string | null = null) =>
  budgetRow({ id, name: id, emoji: "🛒", color: "#c98a5a", parentId }, budget, spent);

it("puts over-budget and nearly used-up rows first and folds unused ones", () => {
  const { clusters, unused, overCount } = organizeBudgetRows([
    row("calm", 100, 10),
    row("idle", 0, 0),
    row("near", 100, 75),
    row("unplanned", 0, 50),
    row("over", 100, 101),
  ]);
  expect(clusters.map((c) => c.rows[0].categoryId)).toEqual(["over", "near", "unplanned", "calm"]);
  expect(unused.map((r) => r.categoryId)).toEqual(["idle"]);
  expect(overCount).toBe(1);
});

it("does not call unplanned spending or an exactly used budget over", () => {
  expect(row("a", 0, 50).status).toBe("unbudgeted");
  expect(row("b", 100, 100).status).toBe("near");
  expect(row("refund", 0, -50).status).toBe("unbudgeted");
});

it("keeps a family together under its parent, ranked by its most urgent row", () => {
  const { clusters } = organizeBudgetRows([
    row("rent", 100, 10),
    row("food", 100, 10),
    row("cafes", 100, 200, "food"),
    row("snacks", 0, 0, "food"),
  ]);
  expect(clusters.map((c) => c.parent?.categoryId ?? null)).toEqual(["food", null]);
  expect(clusters[0].rows.map((r) => r.categoryId)).toEqual(["cafes", "food"]);
  expect(clusters[0]).toMatchObject({ budgetCents: 200, spentCents: 210, remainingCents: -10 });
});

it("skips the heading when only one row of a family is in use", () => {
  const { clusters } = organizeBudgetRows([row("food", 0, 0), row("cafes", 100, 20, "food")]);
  expect(clusters).toHaveLength(1);
  expect(clusters[0].parent).toBeNull();
});

it("folds unused sections unless every section is unused", () => {
  const idle = { ...emptyGroup("idle", "Idle"), startCollapsed: true };
  const busy = emptyGroup("busy", "Busy");
  addBudgetRow(busy, row("a", 100, 95));
  expect(organizeSections([idle, busy])).toEqual({ used: [busy], unused: [idle] });
  expect(organizeSections([idle]).used).toEqual([idle]);
  expect(sectionPercent(busy)).toBe(95);
});
