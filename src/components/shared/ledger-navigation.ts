/** Shared functions keep the same mobile slot in both ledgers. Group-only
 * destinations belong in their related workspace rather than shifting these.
 * Settings opens from the avatar menu, leaving the bar to everyday pages. */
export const MOBILE_LEDGER_TABS = [
  { id: "overview", screen: "home", labelKey: "home" },
  { id: "transactions", screen: "history", labelKey: "transactions" },
  { id: "trends", screen: "trends", labelKey: "trends" },
  { id: "budget", screen: "categories", labelKey: "budgetGoals" },
] as const;
