import { expect, it } from "vitest";
import { budgetForMonth } from "@/lib/budget-plan/history";
import { withPlan } from "./budget-plan";
import { initialState } from "./initial";
import type { AppState } from "./types";

it("shows a saved plan from its month onward before the refresh arrives", () => {
  const start = initialState();
  const before = {
    ...start,
    user: { ...start.user, budgetPoolCents: 900 },
    webBudgets: { food: 300, fun: 100 },
  } as unknown as AppState;
  const after = withPlan(
    before,
    {
      budgetPoolCents: 1200,
      allocations: { food: 500 },
      expectedIncome: {},
      newIncomeSources: [],
    },
    "2026-11",
  );
  const at = (month: string) =>
    budgetForMonth(
      { poolCents: after.user.budgetPoolCents, budgets: after.webBudgets, incomeSources: [] },
      after.budgetChanges,
      month,
    );
  expect(at("2026-10")).toMatchObject({ poolCents: 900, budgets: { food: 300, fun: 100 } });
  expect(at("2026-12")).toMatchObject({ poolCents: 1200, budgets: { food: 500, fun: 100 } });
});
