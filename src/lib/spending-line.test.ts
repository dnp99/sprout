import { expect, it } from "vitest";
import { spendingLine } from "./spending-line";
import type { Transaction } from "./types";

const row = (date: string, amountCents: number, extra: Partial<Transaction> = {}) =>
  ({
    occurredAt: `${date}T12:00:00Z`,
    amountCents,
    isIncome: false,
    kind: "expense",
    excludeFromBudget: false,
    ...extra,
  }) as Transaction;

it("adds up the month to today, netting refunds and ignoring income and excluded rows", () => {
  const line = spendingLine(
    [
      row("2026-11-01", -1000),
      row("2026-11-03", -500),
      row("2026-11-04", 200, { kind: "reimbursement" }),
      row("2026-11-04", 9000, { isIncome: true, kind: "income" }),
      row("2026-11-04", -700, { excludeFromBudget: true }),
      row("2026-10-31", -9999),
    ],
    "2026-11",
    "2026-11-05",
  );
  expect(line).toEqual({ totals: [1000, 1000, 1500, 1300, 1300], days: 30, todayIndex: 4 });
});

it("ends on a record dated after today, so the line matches the spent figure", () => {
  const line = spendingLine([row("2026-11-07", -400)], "2026-11", "2026-11-05");
  expect(line.totals).toHaveLength(7);
  expect(line.totals.at(-1)).toBe(400);
  expect(line.todayIndex).toBe(4);
});

it("covers a whole past month and leaves an empty future one blank", () => {
  expect(spendingLine([row("2026-02-03", -100)], "2026-02", "2026-11-05")).toMatchObject({
    days: 28,
    todayIndex: null,
  });
  expect(spendingLine([row("2026-02-03", -100)], "2026-02", "2026-11-05").totals).toHaveLength(28);
  expect(spendingLine([], "2026-12", "2026-11-05").totals).toEqual([]);
});
