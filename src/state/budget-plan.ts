import type { StoreApi } from "zustand/vanilla";
import { trackEvent } from "@/lib/analytics";
import { saveBudgetPlanApi } from "@/lib/api";
import { LIMIT, withAmount } from "@/lib/budget-plan/history";
import type { BudgetPlanPatch } from "@/lib/budget-plan/validation";
import type { AppState, AppStore } from "./types";

/** The state after a saved plan, by the server's own rules. */
export function withPlan(
  state: AppState,
  plan: BudgetPlanPatch,
  month: string,
): Pick<AppState, "user" | "webBudgets" | "budgetChanges"> {
  let budgetChanges = state.budgetChanges;
  const apply = (subject: string, cents: number, currentCents: number) => {
    const rows = budgetChanges.filter((change) => change.subject === subject);
    const next = withAmount(rows, month, cents, currentCents);
    budgetChanges = [
      ...budgetChanges.filter((change) => change.subject !== subject),
      ...next.rows.map((row) => ({ ...row, subject })),
    ];
    return next.currentCents;
  };
  const { user, webBudgets } = state;
  return {
    user: {
      ...user,
      budgetPoolCents:
        plan.budgetPoolCents === undefined
          ? user.budgetPoolCents
          : apply(LIMIT, plan.budgetPoolCents, user.budgetPoolCents),
    },
    webBudgets: {
      ...webBudgets,
      ...Object.fromEntries(
        Object.entries(plan.allocations).map(([id, cents]) => [
          id,
          apply(id, cents, webBudgets[id] ?? 0),
        ]),
      ),
    },
    budgetChanges,
  };
}

export function budgetPlanActions(
  set: StoreApi<AppStore>["setState"],
  get: StoreApi<AppStore>["getState"],
  load: () => Promise<unknown>,
): Pick<AppStore, "saveBudgetPlan"> {
  return {
    saveBudgetPlan: async (plan, month) => {
      const { id: userId, budgetPoolCents } = get().user;
      await saveBudgetPlanApi(plan, month);
      if (get().user.id !== userId) return;
      // Funnel step: fire once when the budget goes from unset (0) to a real
      // value. No amount is sent — just that a budget now exists.
      if (budgetPoolCents === 0 && (plan.budgetPoolCents ?? 0) > 0) trackEvent("budget_set");
      // The committed amounts show at once, even if the refresh below fails.
      set((prev) => withPlan(prev, plan, month));
      await load();
    },
  };
}
