import { describe, expect, it } from "vitest";
import { buildBudgetTrackingView, categoryPageRow } from "./budget-view";
import type { Category, RecurringItem, Transaction } from "./types";

const categories: Category[] = [
  {
    id: "bills",
    name: "Bills & rent",
    emoji: "🏠",
    color: "#d97a54",
    monthlyBudgetCents: 0,
    spentCents: 0,
  },
  {
    id: "groceries",
    name: "Groceries",
    emoji: "🛒",
    color: "#c98a5a",
    monthlyBudgetCents: 0,
    spentCents: 0,
  },
];

const recurring: RecurringItem[] = [
  {
    id: "rent",
    name: "Rent",
    emoji: "🏠",
    amountCents: -185000,
    cadence: "monthly",
    dayOfMonth: 1,
    dayOfWeek: null,
    monthOfYear: null,
    categoryId: "bills",
    frequencyLabel: "Monthly · 1st",
    paused: false,
    isIncome: false,
  },
];

const txns: Transaction[] = [
  {
    id: "t1",
    merchant: "Rent",
    emoji: "🏠",
    categoryId: "bills",
    categoryName: "Bills & rent",
    amountCents: -185000,
    method: "Bank",
    status: "posted",
    dateLabel: "Jul 1",
    occurredAt: "2026-07-01T12:00:00.000Z",
    isIncome: false,
  },
  {
    id: "t2",
    merchant: "Trader Joe's",
    emoji: "🛒",
    categoryId: "groceries",
    categoryName: "Groceries",
    amountCents: -12000,
    method: "Visa",
    status: "posted",
    dateLabel: "Jul 2",
    occurredAt: "2026-07-02T12:00:00.000Z",
    isIncome: false,
  },
];

describe("buildBudgetTrackingView", () => {
  it("groups recurring-backed categories as fixed and computes summary totals", () => {
    const view = buildBudgetTrackingView({
      totalBudgetCents: 300000,
      budgets: { bills: 200000, groceries: 50000 },
      categories,
      recurring,
      transactions: txns,
      monthKey: "2026-07",
      labels: { fixed: "Fixed", flexible: "Flexible" },
    });

    expect(view.monthLabel).toBe("July 2026");
    expect(view.allocatedCents).toBe(250000);
    expect(view.leftToAllocateCents).toBe(50000);
    expect(view.spentCents).toBe(197000);
    expect(view.leftToSpendCents).toBe(103000);
    // $2,000 fixed plan less $1,850 rent paid.
    expect(view.setAsideCents).toBe(15000);

    expect(view.groups.map((group) => group.id)).toEqual(["fixed", "flexible"]);
    expect(view.groups[0].rows.map((row) => row.categoryId)).toEqual(["bills"]);
    expect(view.groups[1].rows.map((row) => row.categoryId)).toEqual(["groceries"]);
  });

  it("marks overspent rows and over-budget months", () => {
    const view = buildBudgetTrackingView({
      totalBudgetCents: 100000,
      budgets: { bills: 40000, groceries: 30000 },
      categories,
      recurring,
      transactions: txns,
      monthKey: "2026-07",
      labels: { fixed: "Fixed", flexible: "Flexible" },
    });

    expect(view.overSpent).toBe(true);
    expect(view.leftToSpendCents).toBe(-97000);
    expect(view.groups[0].rows[0].status).toBe("over");
  });

  it("honors an explicit preference over the legacy recurring and name inference", () => {
    const view = buildBudgetTrackingView({
      totalBudgetCents: 300000,
      budgets: { bills: 200000, groceries: 50000 },
      categories: [
        { ...categories[0], budgetGroup: "flexible" },
        { ...categories[1], budgetGroup: "fixed" },
      ],
      recurring,
      transactions: txns,
      monthKey: "2026-07",
      labels: { fixed: "Fixed", flexible: "Flexible" },
    });

    expect(view.groups[0].rows.map((row) => row.categoryId)).toEqual(["groceries"]);
    expect(view.groups[1].rows.map((row) => row.categoryId)).toEqual(["bills"]);
  });

  it("keeps covered spending in its parent's section, without changing the totals", () => {
    const build = (budgets: Record<string, number>) =>
      buildBudgetTrackingView({
        totalBudgetCents: 300000,
        budgets,
        categories: [
          { ...categories[0], budgetGroup: "fixed" },
          { ...categories[1], parentId: "bills", budgetGroup: "flexible" },
        ],
        recurring: [],
        transactions: txns,
        monthKey: "2026-07",
        labels: { fixed: "Fixed", flexible: "Flexible" },
      });
    const sections = (view: ReturnType<typeof build>) =>
      view.groups.map((group) => [group.id, group.rows.map((row) => row.categoryId)]);

    const covered = build({ bills: 200000 });
    expect(sections(covered)).toEqual([["fixed", ["bills", "groceries"]]]);
    expect(covered.groups[0].rows[1]).toMatchObject({
      status: "covered",
      coveredBy: "Bills & rent",
    });
    expect(covered.setAsideCents).toBe(3000);
    expect(covered.groups[0].spentCents).toBe(covered.spentCents);

    // Its own amount, or a parent without one, leaves its own setting in charge.
    const own = [
      ["fixed", ["bills"]],
      ["flexible", ["groceries"]],
    ];
    expect(sections(build({ bills: 200000, groceries: 100 }))).toEqual(own);
    expect(sections(build({}))).toEqual(own);
    expect(build({}).spentCents).toBe(covered.spentCents);
  });
});

describe("categoryPageRow", () => {
  const make = (id: string, parentId: string | null = null) => ({
    ...categories[0],
    id,
    name: id,
    parentId,
    // This month's total, which a past month must not show.
    spentCents: 99900,
  });
  const buy = (categoryId: string, amountCents: number, occurredAt: string) => ({
    ...txns[0],
    id: categoryId + occurredAt,
    categoryId,
    amountCents,
    occurredAt,
  });
  const page = (parentBudget: number, childBudget: number, id: string, own?: boolean) => {
    const family = [make("Shopping"), make("Gifts", "Shopping")];
    return categoryPageRow(
      family.find((c) => c.id === id)!,
      {
        categories: family,
        budgets: { Shopping: parentBudget, Gifts: childBudget },
        transactions: [
          buy("Shopping", -4000, "2026-05-10T12:00:00.000Z"),
          buy("Gifts", -32000, "2026-05-11T12:00:00.000Z"),
          buy("Gifts", -700, "2026-06-11T12:00:00.000Z"),
        ],
        monthKey: "2026-05",
        own,
      },
    );
  };

  it("gives a parent its family's figures for the month, and its general row only its own", () => {
    expect(page(30000, 0, "Shopping")).toMatchObject({
      budgetCents: 30000,
      spentCents: 36000,
      status: "over",
    });
    expect(page(30000, 0, "Shopping", true)).toMatchObject({
      spentCents: 4000,
      status: "covered",
      coveredBy: "Shopping",
    });
    expect(page(0, 0, "Shopping", true)).toMatchObject({ spentCents: 4000, status: "unbudgeted" });
  });

  it("says who covers a subcategory, unless it has its own amount", () => {
    expect(page(30000, 0, "Gifts")).toMatchObject({ status: "covered", coveredBy: "Shopping" });
    expect(page(30000, 50000, "Gifts")).toMatchObject({ status: "ok", coveredBy: undefined });
    // Without a parent amount, part of the family was never planned for.
    expect(page(0, 50000, "Shopping")).toMatchObject({ budgetCents: 50000, status: "unbudgeted" });
  });
});
