/** Shared functions keep the same mobile slot in both ledgers. Group-only
 * destinations belong in their related workspace rather than shifting these. */
export const MOBILE_LEDGER_TABS = [
  { id: "transactions", screen: "history", labelKey: "transactions" },
  { id: "budget", screen: "categories", labelKey: "budgetGoals" },
  { id: "overview", screen: "home", labelKey: "home" },
  { id: "trends", screen: "trends", labelKey: "trends" },
  { id: "settings", screen: "settings", labelKey: "settings" },
] as const;
