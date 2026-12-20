import { describe, expect, it } from "vitest";
import { budgetGuidance } from "./budget-guidance";
import type { RecurringItem } from "./types";

// July 2026 has 31 days. "now" = the 16th → 15 days left, 16 elapsed.
const NOW = new Date(2026, 6, 16, 12);
const guide = (spentCents: number, recurring: RecurringItem[] = [], over = {}) =>
  budgetGuidance(
    { daysLeft: 15, budgetCents: 500100, spentCents, ...over },
    recurring,
    over && "now" in over ? (over.now as Date) : NOW,
  );
const salary = (dayOfMonth: number) =>
  ({
    id: "r1",
    name: "Salary",
    emoji: "💰",
    amountCents: 320000,
    cadence: "monthly",
    dayOfMonth,
    dayOfWeek: null,
    monthOfYear: null,
    categoryId: null,
    frequencyLabel: "Monthly",
    paused: false,
    isIncome: true,
  }) as RecurringItem;

describe("budgetGuidance", () => {
  it("gives only a daily amount when on track", () => {
    expect(guide(4298)).toEqual([{ key: "daily", params: { daily: "$310" } }]);
  });
  it("formats money for the locale", () => {
    const [m] = budgetGuidance(
      { daysLeft: 0, budgetCents: 500100, spentCents: 0 },
      [],
      NOW,
      "fr-CA",
    );
    expect(String(m.params?.daily).replace(/\s/g, " ")).toBe("5 001 $");
  });
  it("warns with the overshoot, not a projected total, when the pace lands over", () => {
    // $2,708.63 by day 16 projects to $5,247.97 against $5,001.
    expect(guide(270863)).toEqual([
      { key: "daily", params: { daily: "$143" } },
      { key: "paceOver", params: { over: "$247" } },
    ]);
  });
  it("never says $0 a day while money is left", () => {
    expect(guide(499100)).toContainEqual({ key: "daily", params: { daily: "$0.62" } });
  });
  it("does not project from the first few days", () => {
    const messages = guide(200000, [], { daysLeft: 28, now: new Date(2026, 6, 3, 12) });
    expect(messages.map((m) => m.key)).toEqual(["daily"]);
  });
  it("only counts down the month once nothing is left", () => {
    expect(guide(564000)).toEqual([{ key: "daysLeft", params: { days: 15 } }]);
    expect(guide(500100, [salary(18)])).toEqual([{ key: "daysLeft", params: { days: 15 } }]);
  });
  it("spreads the money until a paycheck that lands soon", () => {
    expect(guide(462000, [salary(18)])).toEqual([
      { key: "dailyUntilPayday", params: { daily: "$191" } },
      { key: "payday", params: { days: 2, amount: "+$3,200" } },
    ]);
    expect(guide(462000, [salary(16)])[0].key).toBe("daily");
    expect(guide(4298, [salary(30)]).map((m) => m.key)).toEqual(["daily"]);
  });
  it("stays silent without a budget", () => {
    expect(guide(4298, [], { budgetCents: 0 })).toEqual([]);
  });
});
