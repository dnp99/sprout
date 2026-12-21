import { expect, it } from "vitest";
import type { SummaryData } from "@/lib/api";
import { initialState } from "./initial";
import { withSummary } from "./reconcile";
import type { AppState } from "./types";

it("follows saved category budgets on every refresh, dropping deleted categories", () => {
  const previous = {
    ...initialState(),
    loaded: true,
    webBudgets: { food: 100, deleted: 500 },
  } as unknown as AppState;
  const summary = {
    categories: [{ id: "food", monthlyBudgetCents: 300 }],
  } as unknown as SummaryData;
  expect(withSummary(previous, summary).webBudgets).toEqual({ food: 300 });
});
