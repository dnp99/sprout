import { expect, it } from "vitest";
import {
  amountIn,
  BUDGET_START,
  budgetForMonth,
  LIMIT,
  mergeAmounts,
  requestedMonth,
  withAmount,
} from "./history";

const months = ["2026-09", "2026-10", "2026-11", "2026-12"];

it("uses the current amount for every month until something changes", () => {
  expect(amountIn([], "2020-01", 500)).toBe(500);
});
it("applies a change from its month onward and leaves earlier months alone", () => {
  const { rows, currentCents } = withAmount([], "2026-11", 700, 500);
  expect(months.map((month) => amountIn(rows, month, currentCents))).toEqual([500, 500, 700, 700]);
  expect(currentCents).toBe(700);
});
it("lets a later month keep its own amount when an earlier one changes", () => {
  const december = withAmount([], "2026-12", 700, 500);
  const next = withAmount(december.rows, "2026-10", 600, december.currentCents);
  expect(months.map((month) => amountIn(next.rows, month, 0))).toEqual([500, 600, 600, 700]);
  expect(next.currentCents).toBe(700);
});
it("changes nothing when the month already has that amount", () => {
  const { rows } = withAmount([], "2026-10", 700, 500);
  expect(withAmount(rows, "2026-12", 700, 700).rows).toBe(rows);
  expect(withAmount([], "2026-12", 500, 500).rows).toEqual([]);
});
it("merges two categories month by month", () => {
  const a = withAmount([], "2026-10", 300, 100);
  expect(mergeAmounts(a, { rows: [], currentCents: 50 })).toEqual([
    { month: BUDGET_START, amountCents: 150 },
    { month: "2026-10", amountCents: 350 },
  ]);
  expect(mergeAmounts({ rows: [], currentCents: 1 }, { rows: [], currentCents: 2 })).toEqual([]);
});
it("builds a month's whole budget", () => {
  const current = {
    poolCents: 900,
    budgets: { food: 400, fun: 80 },
    incomeSources: [
      { id: "pay", name: "Pay", emoji: "💼", expectedMonthlyCents: 1000, sortOrder: 0 },
    ],
  };
  const changes = [
    { subject: LIMIT, month: BUDGET_START, amountCents: 700 },
    { subject: LIMIT, month: "2026-12", amountCents: 900 },
    { subject: "food", month: BUDGET_START, amountCents: 300 },
    { subject: "food", month: "2026-11", amountCents: 400 },
    { subject: "pay", month: BUDGET_START, amountCents: 0 },
    { subject: "pay", month: "2026-12", amountCents: 1000 },
  ];
  const november = budgetForMonth(current, changes, "2026-11");
  expect(november).toMatchObject({ poolCents: 700, budgets: { food: 400, fun: 80 } });
  expect(november.incomeSources[0].expectedMonthlyCents).toBe(0);
  expect(budgetForMonth(current, changes, "2026-12")).toEqual(current);
});
it("accepts past and current months, and treats older apps as saving now", () => {
  const now = new Date("2026-12-31T20:00:00Z");
  expect(requestedMonth({}, now)).toBe("2026-12");
  expect(requestedMonth({ month: "2026-03" }, now)).toBe("2026-03");
  // Already January where the device is.
  expect(requestedMonth({ month: "2027-01" }, now)).toBe("2027-01");
  for (const month of ["2027-02", "2026-13", "0000-00", "2026-1", 202612, null])
    expect(requestedMonth({ month }, now)).toBeNull();
});
