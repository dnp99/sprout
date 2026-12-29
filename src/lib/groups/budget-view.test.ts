import { expect, it } from "vitest";
import { buildGroupBudgetView, UNCATEGORIZED_ROW } from "./budget-view";
import type { GroupSnapshot } from "./dto";

const labels = {
  general: (name: string) => `${name} (general)`,
  other: "Other categories",
  uncategorized: "Uncategorized",
};
const category = (id: string, parentId: string | null = null, archived = false) => ({
  id,
  name: id,
  parentId,
  archived,
  emoji: "🛒",
  color: "#c98a5a",
});
function view(
  poolCents: number,
  allocations: Record<string, number>,
  categorySpending: Record<string, number>,
) {
  const spendingCents = Object.values(categorySpending).reduce((a, b) => a + b, 0);
  return buildGroupBudgetView(
    {
      categories: [
        category("food"),
        category("groceries", "food"),
        category("home"),
        category("wifi", "home"),
        category("travel"),
        category("old", null, true),
      ],
      budget: { poolCents, allocations, exists: true },
      summary: { spendingCents, categorySpending },
    } as unknown as GroupSnapshot,
    labels,
  );
}

it("groups by parent and keeps section totals equal to their rows", () => {
  const result = view(100000, { food: 10000, groceries: 40000 }, { groceries: 45000, travel: 500 });
  expect(result.groups.map((g) => [g.id, g.rowCount, g.startCollapsed])).toEqual([
    ["food", 2, false],
    ["home", 2, true],
    ["other", 1, false],
  ]);
  expect(result.groups[0]).toMatchObject({
    budgetCents: 50000,
    spentCents: 45000,
    remainingCents: 5000,
  });
  expect(result.groups[0].rows[0].name).toBe("food (general)");
  expect(result.groups[0].rows[1].status).toBe("over");
  expect(result).toMatchObject({ allocatedCents: 50000, leftToSpendCents: 54500 });
});

it("lists uncategorized and archived spending so rows add up to the month", () => {
  const result = view(0, {}, { uncategorized: 700, old: 300 });
  const rows = result.groups.flatMap((g) => g.rows);
  expect(rows.find((r) => r.categoryId === UNCATEGORIZED_ROW)?.spentCents).toBe(700);
  expect(rows.find((r) => r.categoryId === "old")?.spentCents).toBe(300);
  expect(rows.reduce((sum, r) => sum + r.spentCents, 0)).toBe(result.spentCents);
  expect(result.hasBudget).toBe(false);
  expect(result.groups.map((g) => g.id)).toEqual(["other"]);
});

it("leaves out archived categories with no money in the month", () => {
  expect(view(100, {}, {}).groups.flatMap((g) => g.rows.map((r) => r.categoryId))).not.toContain(
    "old",
  );
});

it("covers a subcategory without an amount, but not one that has its own", () => {
  const rows = (allocations: Record<string, number>) =>
    view(100000, allocations, { groceries: 45000 }).groups[0].rows;
  expect(rows({ food: 10000 })[1]).toMatchObject({ status: "covered", coveredBy: "food" });
  expect(rows({ food: 10000, groceries: 50000 })[1].coveredBy).toBeUndefined();
  expect(view(100000, { food: 10000 }, {}).groups[0].familyId).toBe("food");
});
