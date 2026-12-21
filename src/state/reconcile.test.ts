import { expect, it } from "vitest";
import type { SummaryData } from "@/lib/api";
import { initialState } from "./initial";
import { withSummary } from "./reconcile";

it("follows saved category budgets on every refresh, dropping deleted categories", () => {
  const previous = { ...initialState(), loaded: true, webBudgets: { food: 100, deleted: 500 } };
  const summary = {
    categories: [{ id: "food", monthlyBudgetCents: 300 }],
  } as unknown as SummaryData;
  expect(withSummary(previous, summary).webBudgets).toEqual({ food: 300 });
});
