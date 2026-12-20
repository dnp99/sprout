import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ledgerNow } from "./calendar";
import { projectMonthPace } from "./cash-flow";
import { currentMonthKey, monthlyTrend } from "./trends";
import { buildTrendsPage } from "./trends-page";
import type { Transaction } from "./types";

const originalTz = process.env.TZ;
beforeEach(() => {
  // 9 pm on Dec 31 in Toronto; UTC has already started January.
  process.env.TZ = "America/Toronto";
  vi.useFakeTimers({ now: new Date("2027-01-01T02:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

it("keeps reports in the local month on its last evening", () => {
  expect(ledgerNow().toISOString()).toBe("2026-12-31T12:00:00.000Z");
  expect(currentMonthKey()).toBe("2026-12");
  expect(
    monthlyTrend([])
      .map((m) => m.key)
      .pop(),
  ).toBe("2026-12");
  // December is complete on its last day, so there is nothing left to project.
  expect(projectMonthPace({ key: "2027-01", expenseCents: 100 }, ledgerNow())).toBeNull();
});

it("still counts tomorrow's records as future", () => {
  const row = {
    occurredAt: "2027-01-01T12:00:00Z",
    amountCents: -500,
    isIncome: false,
  } as Transaction;
  const page = buildTrendsPage({
    transactions: [row],
    period: "month",
    month: "2027-01",
    side: "spending",
  });
  expect(page.future.count).toBe(1);
});
