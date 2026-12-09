import { describe, expect, it } from "vitest";
import {
  overviewHeroMetrics,
  previousMonthKey,
  pctChange,
  type OverviewHeroTotals,
} from "./overview-hero-metrics";
import type { Transaction } from "./types";

const totals = (over: Partial<OverviewHeroTotals>): OverviewHeroTotals => ({
  spendingCents: 0,
  incomeCents: 0,
  netCents: 0,
  ...over,
});

const txn = (over: Partial<Transaction>): Transaction =>
  ({
    id: Math.random().toString(36).slice(2),
    merchant: "Test",
    emoji: "🏷️",
    categoryId: null,
    categoryName: "",
    occurredAt: "2026-06-15",
    createdAt: "2026-06-15T00:00:00.000Z",
    amountCents: -1000,
    isIncome: false,
    excludeFromBudget: false,
    ...over,
  }) as Transaction;

describe("previousMonthKey", () => {
  it("steps back one month", () => {
    expect(previousMonthKey("2026-07")).toBe("2026-06");
  });
  it("wraps across the year boundary", () => {
    expect(previousMonthKey("2026-01")).toBe("2025-12");
  });
});

describe("pctChange", () => {
  it("computes a signed percentage", () => {
    expect(pctChange(90, 100)).toBeCloseTo(-10);
    expect(pctChange(120, 100)).toBeCloseTo(20);
  });
  it("returns null with no prior base", () => {
    expect(pctChange(100, 0)).toBeNull();
  });
});

describe("overviewHeroMetrics", () => {
  it("pulls spending/income/net from the summary and rate from income", () => {
    const model = overviewHeroMetrics(
      totals({ spendingCents: 270800, incomeCents: 450000, netCents: 179200 }),
      [],
      "2026-07",
    );
    expect(model.spendingCents).toBe(270800);
    expect(model.incomeCents).toBe(450000);
    expect(model.netCents).toBe(179200);
    // 179200 / 450000 = 39.8% -> 40
    expect(model.savingsRatePct).toBe(40);
  });

  it("returns a null savings rate when there is no income", () => {
    const model = overviewHeroMetrics(
      totals({ spendingCents: 5000, incomeCents: 0, netCents: -5000 }),
      [],
      "2026-07",
    );
    expect(model.savingsRatePct).toBeNull();
  });

  it("derives deltas from the previous month's ledger totals", () => {
    const prev = [
      txn({ occurredAt: "2026-06-10", amountCents: -20000 }),
      txn({ occurredAt: "2026-06-12", amountCents: 100000, isIncome: true }),
    ];
    const model = overviewHeroMetrics(
      totals({ spendingCents: 10000, incomeCents: 120000, netCents: 110000 }),
      prev,
      "2026-07",
    );
    // spending 10000 vs 20000 -> -50%; income 120000 vs 100000 -> +20%
    expect(model.spendingDeltaPct).toBeCloseTo(-50);
    expect(model.incomeDeltaPct).toBeCloseTo(20);
  });

  it("returns null deltas when the previous month had nothing", () => {
    const model = overviewHeroMetrics(
      totals({ spendingCents: 10000, incomeCents: 120000, netCents: 110000 }),
      [],
      "2026-07",
    );
    expect(model.spendingDeltaPct).toBeNull();
    expect(model.incomeDeltaPct).toBeNull();
  });
});
