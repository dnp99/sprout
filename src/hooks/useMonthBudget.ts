import { useCallback, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { budgetForMonth, type StandingBudget } from "@/lib/budget-plan/history";
import { resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";

/** The Personal budget for any month, for screens that compare several. */
export function useBudgetForMonth(): (month: string) => StandingBudget {
  const { poolCents, budgets, incomeSources, changes } = useStore(
    useShallow((s) => ({
      poolCents: s.user.budgetPoolCents,
      budgets: s.webBudgets,
      incomeSources: s.incomeSources,
      changes: s.budgetChanges,
    })),
  );
  return useCallback(
    (month) => budgetForMonth({ poolCents, budgets, incomeSources }, changes, month),
    [poolCents, budgets, incomeSources, changes],
  );
}

export function useMonthBudget(month: string): StandingBudget {
  const forMonth = useBudgetForMonth();
  return useMemo(() => forMonth(month), [forMonth, month]);
}

/** The month Budget is showing, which is also the one its forms change. */
export function useBudgetViewMonth(): string {
  return useStore((s) => resolveViewMonth(s.viewMonthKey, s.transactions));
}
