import { describe, expect, it } from "vitest";
import type { SpendingRecord } from "./overview-insights";
import { categoryHistory } from "./trends-history";
import { DEFAULT_TRENDS_FILTERS } from "./trends-page";
import type { Category } from "./types";

const NOW = new Date("2026-12-19T12:00:00Z");
const context = {
  categories: [
    { id: "food", name: "Groceries" },
    { id: "snacks", name: "Snacks", parentId: "food" },
  ] as Category[],
  recurring: [],
};
const row = (day: string, amountCents: number, categoryId = "food") =>
  ({
    id: day + categoryId,
    merchant: "Maple Market",
    categoryId,
    categoryName: categoryId,
    amountCents,
    isIncome: false,
    occurredAt: `${day}T12:00:00Z`,
  }) as SpendingRecord;
const rows = [
  row("2026-10-05", -4000, "travel"),
  row("2026-11-05", -6000),
  row("2026-11-25", -2000, "snacks"),
  row("2026-12-05", -5000),
  row("2026-12-06", -2500, "snacks"),
];
const history = (key: string, input = {}) =>
  categoryHistory(
    { transactions: rows, month: "2026-12", side: "spending", now: NOW, ...input },
    key,
    context,
  );

describe("categoryHistory", () => {
  it("covers the whole family over six months, ending with the month on screen", () => {
    const { months, current, worthShowing } = history("food");
    expect(months.map((m) => m.cents)).toEqual([0, 0, 0, 0, 8000, 7500]);
    expect(months[0].key).toBe("2026-07");
    // December 1–19 against November 1–19.
    expect(current.comparison).toMatchObject({ cutoffDay: 19, deltaCents: 1500 });
    expect(worthShowing).toBe(true);
    expect(history("snacks").months.at(-1)!.cents).toBe(2500);
    expect(history("own:food").months.at(-1)!.cents).toBe(5000);
  });

  it("averages finished months since records began", () => {
    // October (nothing in this category) and November; not July, not December so far.
    expect(history("food").averageCents).toBe(4000);
    expect(history("food", { month: "2026-11" }).averageCents).toBe(4000);
    expect(history("food", { now: new Date("2027-01-02T12:00:00Z") }).averageCents).toBe(5167);
  });

  it("follows the page's cut-off day, and waits for a second month", () => {
    const filters = { ...DEFAULT_TRENDS_FILTERS, throughDate: "2026-12-05" };
    expect(history("food", { filters }).months.at(-1)!.cents).toBe(5000);
    expect(history("travel").worthShowing).toBe(false);
  });
});
