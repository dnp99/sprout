import { describe, expect, it } from "vitest";
import { cashFlowCsv, cashFlowSummary, monthlyCashFlow, projectMonthPace } from "./cash-flow";
import type { Transaction } from "./types";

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
    occurredAt: iso(2026, 5, 10),
    isIncome: false,
    ...o,
  };
}

const ROWS: Transaction[] = [
  // June: income 3000.00, expenses 70.00 → net +2930.00
  txn({
    amountCents: 300000,
    isIncome: true,
    incomeSourceName: "Paychecks",
    occurredAt: iso(2026, 5, 1),
  }),
  txn({ amountCents: -5000, categoryName: "Groceries", emoji: "🛒", occurredAt: iso(2026, 5, 10) }),
  txn({
    amountCents: -2000,
    categoryName: "Dining out",
    emoji: "🍽️",
    occurredAt: iso(2026, 5, 12),
  }),
  // Internal move — excluded everywhere.
  txn({
    amountCents: -100000,
    categoryName: "Transfer",
    excludeFromBudget: true,
    occurredAt: iso(2026, 5, 5),
  }),
  // A second income category in June.
  txn({
    amountCents: 40000,
    isIncome: true,
    incomeSourceName: "Side gig",
    emoji: "💼",
    occurredAt: iso(2026, 5, 20),
  }),
  // May: expenses only 300.00 → net −300.00 (dipped into savings).
  txn({ amountCents: -30000, categoryName: "Rent", emoji: "🏠", occurredAt: iso(2026, 4, 3) }),
];

describe("monthlyCashFlow", () => {
  it("returns income/expense/net per key, oldest first, excluding transfers", () => {
    const rows = monthlyCashFlow(ROWS, ["2026-05", "2026-06"]);
    expect(rows.map((r) => r.key)).toEqual(["2026-05", "2026-06"]);

    const may = rows[0];
    expect(may.incomeCents).toBe(0);
    expect(may.expenseCents).toBe(30000);
    expect(may.netCents).toBe(-30000);

    const june = rows[1];
    expect(june.incomeCents).toBe(340000); // 3000 + 400, the 1000 transfer excluded
    expect(june.expenseCents).toBe(7000); // 50 + 20
    expect(june.netCents).toBe(333000);
  });
});

describe("cashFlowSummary", () => {
  it("computes net and savings rate", () => {
    const s = cashFlowSummary({ incomeCents: 340000, expenseCents: 7000 });
    expect(s.netCents).toBe(333000);
    expect(s.savingsRatePct).toBe(98); // round(333000/340000 * 100)
  });

  it("returns a null rate when there's no income", () => {
    const s = cashFlowSummary({ incomeCents: 0, expenseCents: 30000 });
    expect(s.netCents).toBe(-30000);
    expect(s.savingsRatePct).toBeNull();
  });

  it("can go negative when you overspend income", () => {
    const s = cashFlowSummary({ incomeCents: 10000, expenseCents: 15000 });
    expect(s.netCents).toBe(-5000);
    expect(s.savingsRatePct).toBe(-50);
  });
});

describe("cashFlowCsv", () => {
  it("renders a Month/Income/Expenses/Net table with plain signed decimals", () => {
    const series = monthlyCashFlow(ROWS, ["2026-05", "2026-06"]);
    expect(cashFlowCsv(series)).toBe(
      [
        "Month,Income,Expenses,Net",
        "May 2026,0.00,300.00,-300.00",
        "June 2026,3400.00,70.00,3330.00",
      ].join("\n"),
    );
  });
});

describe("projectMonthPace", () => {
  // 10 of 31 days into July → scale by 31/10 = 3.1×.
  const now = new Date(Date.UTC(2026, 6, 10, 12));

  it("extrapolates the in-progress month's spend to a full-month estimate", () => {
    const p = projectMonthPace({ key: "2026-07", expenseCents: 100000 }, now);
    expect(p).toEqual({
      key: "2026-07",
      projectedExpenseCents: 310000, // 100000 × 31 / 10
      daysElapsed: 10,
      daysInMonth: 31,
    });
  });

  it("returns null for a past month (already complete)", () => {
    expect(projectMonthPace({ key: "2026-06", expenseCents: 100000 }, now)).toBeNull();
  });

  it("returns null on the last day of the month (nothing left to project)", () => {
    const lastDay = new Date(Date.UTC(2026, 6, 31, 12));
    expect(projectMonthPace({ key: "2026-07", expenseCents: 100000 }, lastDay)).toBeNull();
  });
});
