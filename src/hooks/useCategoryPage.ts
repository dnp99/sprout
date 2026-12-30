import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useFormatters } from "@/i18n/useFormatters";
import { categoryPageRow } from "@/lib/budget-view";
import { filterTransactions, sortTransactions } from "@/lib/search";
import { useStore } from "@/state/store";
import { useBudgetViewMonth, useMonthBudget } from "./useMonthBudget";

/** What a Personal category's page shows on phones and desktop: the figures of its Budget row
 *  and the transactions behind them, for the month chosen on Budget. `own` narrows a parent to
 *  what was filed on it directly. Null when there is no such category. */
export function useCategoryPage(categoryId: string | null | undefined, own: boolean) {
  const fmt = useFormatters();
  const { categories, transactions } = useStore(
    useShallow((s) => ({ categories: s.categories, transactions: s.transactions })),
  );
  const monthKey = useBudgetViewMonth();
  const { budgets } = useMonthBudget(monthKey);
  const page = useMemo(() => {
    const category = categories.find((c) => c.id === categoryId);
    if (!category) return null;
    // A parent lists its subcategories' transactions too, like the total above them.
    const categoryIds = categories
      .filter((c) => c === category || (!own && c.parentId === category.id))
      .map((c) => c.id);
    return {
      category,
      row: categoryPageRow(category, { categories, budgets, transactions, monthKey, own }),
      transactions: sortTransactions(
        filterTransactions(transactions, { categoryIds, monthKey }),
        "date",
        "desc",
      ),
    };
  }, [categories, transactions, budgets, monthKey, categoryId, own]);
  return page && { ...page, own, monthKey, monthLabel: fmt.monthKey(monthKey) };
}
