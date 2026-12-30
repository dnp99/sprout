import { expect, it } from "vitest";
import { displayOrder, keepOrder, organizeBudgetRows, organizeSections } from "./budget-organize";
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

/** Rows as the view-models build them: `covered` names the paying parent. */
const covered = (id: string, spent: number, parentId: string) =>
  budgetRow({ id, name: id, emoji: "🛒", color: "#c98a5a", parentId }, 0, spent, parentId);

it("counts subcategory spending against the parent's budget", () => {
  const { clusters, overCount, unused } = organizeBudgetRows([
    row("shopping", 30000, 0),
    covered("gifts", 32000, "shopping"),
    covered("tech", 10000, "shopping"),
    covered("clothes", 0, "shopping"),
  ]);
  expect(clusters[0].family).toMatchObject({
    budgetCents: 30000,
    spentCents: 42000,
    remainingCents: -12000,
    status: "over",
    canBudget: false,
  });
  // Nothing was filed on Shopping itself, so there is no "(general)" row.
  expect(clusters[0].rows.map((r) => [r.categoryId, r.status])).toEqual([
    ["gifts", "covered"],
    ["tech", "covered"],
  ]);
  expect(overCount).toBe(1);
  expect(unused.map((r) => r.categoryId)).toEqual(["clothes"]);
});

it("keeps spending filed on the parent visible, without its own meter", () => {
  const { clusters } = organizeBudgetRows([
    row("food", 60000, 8000),
    covered("cafes", 20000, "food"),
  ]);
  expect(clusters[0].rows.map((r) => [r.categoryId, r.status, r.spentCents])).toEqual([
    ["food", "covered", 8000],
    ["cafes", "covered", 20000],
  ]);
});

it("shows a parent with no subcategory spending as a plain row", () => {
  const { clusters } = organizeBudgetRows([row("food", 100, 10), covered("cafes", 0, "food")]);
  expect(clusters).toMatchObject([{ family: null, rows: [{ categoryId: "food", status: "ok" }] }]);
});

it("uses today's limits for a family: near from 75%, over only past 100%", () => {
  const status = (spent: number) =>
    organizeBudgetRows([row("a", 10000, 0), covered("b", spent, "a")]).clusters[0].family?.status;
  expect([7499, 7500, 10000, 10001].map(status)).toEqual(["ok", "near", "near", "over"]);
});

it("adds a subcategory's own amount and counts each problem once", () => {
  const family = (own: number, takeout: number, cafes: number) =>
    organizeBudgetRows([
      row("dining", own, 0),
      row("takeout", 20000, takeout, "dining"),
      covered("cafes", cafes, "dining"),
    ]);
  const fine = family(35000, 21000, 1000);
  expect(fine.clusters[0].family).toMatchObject({ budgetCents: 55000, status: "ok" });
  expect(fine.clusters[0].rows[0]).toMatchObject({ categoryId: "takeout", status: "over" });
  expect(fine.overCount).toBe(1);
  expect(family(35000, 40000, 20000).overCount).toBe(1);
});

it("gives no verdict when only subcategories have amounts", () => {
  const { clusters, overCount } = organizeBudgetRows([
    row("home", 0, 0),
    row("repairs", 100, 50, "home"),
    row("decor", 0, 900, "home"),
  ]);
  expect(clusters[0].family).toMatchObject({
    status: "unbudgeted",
    budgetCents: 100,
    canBudget: false,
  });
  expect(clusters[0].rows.find((r) => r.categoryId === "decor")?.canBudget).toBeUndefined();
  expect(overCount).toBe(0);
});

it("offers one Set budget when nobody in the family has an amount", () => {
  const { clusters, unused } = organizeBudgetRows([
    row("home", 0, 0),
    row("repairs", 0, 50, "home"),
    row("decor", 0, 900, "home"),
  ]);
  expect(clusters[0].family?.canBudget).toBe(true);
  expect(clusters[0].rows.every((r) => r.canBudget === false)).toBe(true);
  expect(unused).toEqual([]);
});

it("lets a refund on one subcategory offset another", () => {
  const { clusters } = organizeBudgetRows([
    row("a", 100, 0),
    covered("b", 150, "a"),
    covered("c", -60, "a"),
  ]);
  expect(clusters[0].family).toMatchObject({ spentCents: 90, status: "near" });
});

it("orders families by their most urgent part", () => {
  const { clusters } = organizeBudgetRows([
    row("rent", 100, 10),
    row("food", 100, 0),
    covered("cafes", 200, "food"),
  ]);
  expect(clusters.map((c) => c.rows[0].categoryId)).toEqual(["cafes", "rent"]);
});

it("skips the heading when only one row of a family is in use", () => {
  const { clusters } = organizeBudgetRows([row("food", 0, 0), row("cafes", 100, 20, "food")]);
  expect(clusters).toHaveLength(1);
  expect(clusters[0].family).toBeNull();
});

it("keeps a group's parent as the heading of its only used subcategory", () => {
  const { clusters, overCount } = organizeBudgetRows(
    [row("food", 0, 0), row("cafes", 100, 200, "food"), row("wifi", 0, 0)],
    true,
  );
  expect(clusters).toHaveLength(1);
  expect(clusters[0].family?.categoryId).toBe("food");
  expect(clusters[0].rows.map((r) => r.categoryId)).toEqual(["cafes"]);
  expect(overCount).toBe(1);
  // A budget on the parent alone is enough to keep its subcategories under it.
  const planned = organizeBudgetRows([row("food", 100, 0), covered("cafes", 0, "food")], true);
  expect(planned.clusters[0]).toMatchObject({ family: { categoryId: "food" }, rows: [] });
});

it("folds unused sections unless every section is unused", () => {
  const idle = { ...emptyGroup("idle", "Idle"), startCollapsed: true };
  const busy = emptyGroup("busy", "Busy");
  addBudgetRow(busy, row("a", 100, 95));
  expect(organizeSections([idle, busy])).toEqual({ used: [busy], unused: [idle] });
  expect(organizeSections([idle]).used).toEqual([idle]);
});

it("holds the order once editing starts, with newly used rows last", () => {
  const order = displayOrder(organizeBudgetRows([row("calm", 100, 10), row("over", 10, 20)]));
  expect(order).toEqual(["over", "calm"]);
  const later = organizeBudgetRows([row("new", 5, 9), row("calm", 5, 10), row("over", 90, 20)]);
  expect(keepOrder(later, order).clusters.map((c) => c.rows[0].categoryId)).toEqual([
    "over",
    "calm",
    "new",
  ]);
});
