import { expect, it } from "vitest";
import type { SpendingRecord } from "./overview-insights";
import { averageMonthCents, spendingBars } from "./spending-bars";
import { buildTrendsPage, trendsRows } from "./trends-page";

const row = (name: string, date: string, amountCents: number, extra = {}) =>
  ({
    id: `${name}${date}${amountCents}`,
    merchant: "Maple Market",
    categoryId: name,
    categoryName: name,
    amountCents,
    isIncome: false,
    occurredAt: `${date}T12:00:00Z`,
    ...extra,
  }) as SpendingRecord;
const context = { categories: [], recurring: [] };
const build = (transactions: SpendingRecord[], max: number) => {
  const page = buildTrendsPage({
    transactions,
    period: "6m",
    month: "2026-11",
    side: "spending",
    now: new Date("2026-12-19T12:00:00Z"),
  });
  return spendingBars(page, trendsRows(page, "category", context), context, max);
};

it("layers each month by the period's largest categories, then the rest", () => {
  const { layers, bars } = build(
    [
      row("Rent", "2026-10-01", -6000),
      row("Food", "2026-10-02", -3000),
      row("Fun", "2026-10-03", -1000),
      row("Rent", "2026-11-01", -6000),
    ],
    2,
  );
  expect(layers).toEqual(["Rent", "Food", null]);
  expect(bars.at(-2)).toEqual({
    key: "2026-10",
    cents: 10000,
    shares: [0.6, 0.3, 0.1],
    layerCents: [6000, 3000, 1000],
  });
  expect(bars.at(-1)!.shares).toEqual([1, 0, 0]);
  expect(bars[0]).toEqual({ key: "2026-06", cents: 0, shares: [0, 0, 0], layerCents: [0, 0, 0] });
});

it("keeps a bar at its month's total when a refund outweighs a category", () => {
  const { layers, bars } = build(
    [
      row("Rent", "2026-11-01", -6000),
      row("Food", "2026-10-01", -5000),
      row("Food", "2026-11-02", 2000, { kind: "reimbursement" }),
    ],
    6,
  );
  expect(layers).toEqual(["Rent", "Food"]);
  expect(bars.at(-1)).toMatchObject({
    cents: 4000,
    shares: [1, 0, 0],
    layerCents: [6000, -2000, 0],
  });
});

it("averages two or more finished months since the first record", () => {
  const months = [
    { key: "2026-09", cents: 0 },
    { key: "2026-10", cents: 3000 },
    { key: "2026-11", cents: 5000 },
    { key: "2026-12", cents: 100 },
  ];
  const records = [row("Food", "2026-10-05", -3000)];
  expect(averageMonthCents(months, records, "2026-12")).toBe(4000);
  expect(averageMonthCents(months, records, null)).toBe(2700);
  expect(averageMonthCents(months.slice(2), records, "2026-12")).toBeNull();
});
