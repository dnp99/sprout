import { describe, expect, it } from "vitest";
import { monthlySpendForKeys, periodMonthKeys, rangeLabel } from "./reports";
import type { Transaction } from "./types";

// Midday so local<->ISO round-trips stay in the intended month regardless of tz.
// `m` is a 0-indexed JS month (5 = June).
const iso = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();

function txn(o: Partial<Transaction>): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    merchant: "M",
    emoji: "🧾",
    categoryId: "c",
    categoryName: "Groceries",
    amountCents: -1000,
    method: "import",
    status: "posted",
    dateLabel: "",
    occurredAt: iso(2026, 6, 10), // July 2026
    isIncome: false,
    ...o,
  };
}

// A small dataset spanning Feb, Jun, Jul 2026 (latest month = "2026-07").
const DATA: Transaction[] = [
  txn({
    occurredAt: iso(2026, 6, 10),
    amountCents: -10000,
    categoryName: "Groceries",
    merchant: "Farm Boy",
  }),
  txn({
    occurredAt: iso(2026, 6, 12),
    amountCents: 50000,
    isIncome: true,
    categoryName: "Income",
    merchant: "Work",
  }),
  txn({
    occurredAt: iso(2026, 6, 13),
    amountCents: -99900,
    excludeFromBudget: true,
    merchant: "Transfer",
  }),
  txn({
    occurredAt: iso(2026, 5, 8),
    amountCents: -5000,
    categoryName: "Dining out",
    merchant: "Uber Eats",
  }),
  txn({
    occurredAt: iso(2026, 1, 20),
    amountCents: -3000,
    categoryName: "Groceries",
    merchant: "Farm Boy",
  }),
];

describe("periodMonthKeys", () => {
  it("covers the right window per period", () => {
    expect(periodMonthKeys("month", "2026-07")).toEqual(["2026-07"]);
    expect(periodMonthKeys("6m", "2026-07")).toEqual([
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
    ]);
    expect(periodMonthKeys("12m", "2026-07")).toHaveLength(12);
    expect(periodMonthKeys("12m", "2026-07")[0]).toBe("2025-08");
    expect(periodMonthKeys("ytd", "2026-07")).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
    ]);
  });
});

describe("monthlySpendForKeys", () => {
  it("buckets spend/income and skips excluded", () => {
    const buckets = monthlySpendForKeys(DATA, ["2026-06", "2026-07"]);
    expect(buckets.map((b) => b.key)).toEqual(["2026-06", "2026-07"]);
    expect(buckets[0].spentCents).toBe(5000); // Jun: Uber Eats
    expect(buckets[1].spentCents).toBe(10000); // Jul: Farm Boy (excluded transfer ignored)
    expect(buckets[1].incomeCents).toBe(50000);
  });
});

describe("rangeLabel", () => {
  it("names one month, one year or a span across years", () => {
    expect(rangeLabel(["2026-07"], "en-CA")).toBe("Jul 2026");
    expect(rangeLabel(["2026-02", "2026-07"], "en-CA")).toBe("Feb–Jul 2026");
    expect(rangeLabel(["2025-08", "2026-01"], "en-CA")).toBe("Aug 2025 – Jan 2026");
  });
});
