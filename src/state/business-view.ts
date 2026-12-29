import type { AppState } from "./types";
/** A Settings drill-down starts clean so unrelated filters cannot hide a business's history. */
export function businessTransactionView(id: string): Partial<AppState> {
  return {
    webView: "transactions",
    mobileScreen: "history",
    txnBusinessId: id,
    txnBusinessPeriod: "all",
    txnCategory: "all",
    txnCategoryIds: [],
    webTxnType: "all",
    txnQuickType: "all",
    txnOrigin: "all",
    txnQuery: "",
    webDateFrom: "",
    // The business period above opens all dates; without a business the month applies again.
    webTxnSelectedMonth: true,
    webDateTo: "",
    txnAmountMin: "",
    txnAmountMax: "",
    mobileTxnScope: "all",
    searchDateFrom: "",
    searchDateTo: "",
  };
}
