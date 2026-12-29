import type { AppState } from "./types";

/** Empty-state recovery matches advanced Reset, keeping query, primary type and
 * selected month under their existing owners. Never touches Group state.
 * Category, amount and quick-type filters are one shared set (plan 038), so both
 * layouts clear them; only layout-specific date scope and sort differ. */
export function personalAdvancedReset(mobile: boolean): Partial<AppState> {
  return {
    txnCategory: "all",
    txnCategoryIds: [],
    txnQuickType: "all",
    txnAmountMin: "",
    txnAmountMax: "",
    txnBusinessId: "all",
    txnOrigin: "all",
    txnBusinessPeriod: "month",
    webDateFrom: "",
    webDateTo: "",
    ...(mobile
      ? { searchDateFrom: "", searchDateTo: "", mobileTxnAllDates: false }
      : { webTxnSelectedMonth: true, webSortKey: "date", webSortDir: "desc" }),
  };
}
