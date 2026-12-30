import type { AppState } from "./types";
import type { SummaryData } from "@/lib/api";
import type { Transaction } from "@/lib/types";

/** Phase 1: merge the summary payload (everything but transactions) and paint
 *  the shell. webBudgets always mirrors the current category budgets (a
 *  month's own come from budgetForMonth); unsaved
 *  edits live in the budget editor's own draft. Flags transactions as
 *  loading only when we don't already have them (so a refresh keeps stale rows
 *  on screen instead of flashing skeletons). */
export function withSummary(prev: AppState, data: SummaryData): Partial<AppState> {
  return {
    user: data.user,
    categories: data.categories,
    summary: data.summary,
    goals: data.goals,
    recurring: data.recurring,
    incomeSources: data.incomeSources,
    budgetChanges: data.budgetChanges,
    businesses: data.businesses,
    askCategorySet: data.askCategorySet,
    loaded: true,
    loadError: false,
    transactionsLoading: prev.transactionsLoading || !prev.loaded,
    selectedCategoryId: prev.selectedCategoryId || data.categories[0]?.id || "",
    addCategoryId: data.categories.some((c) => c.id === prev.addCategoryId)
      ? prev.addCategoryId
      : "",
    webBudgets: Object.fromEntries(data.categories.map((c) => [c.id, c.monthlyBudgetCents])),
  };
}

/** Phase 2: merge the transaction set once it arrives. */
export function withTransactions(prev: AppState, transactions: Transaction[]): Partial<AppState> {
  return {
    transactions,
    transactionsLoading: false,
    selectedTxnId: prev.selectedTxnId || transactions[0]?.id || "",
  };
}
