import type { AppState } from "@/state/types";

type PersonalView = Pick<
  AppState,
  | "user"
  | "viewMonthKey"
  | "txnBusinessId"
  | "txnOrigin"
  | "txnBusinessPeriod"
  | "mobileTxnScope"
  | "mobileTxnAllDates"
  | "txnQuickType"
  | "txnCategory"
  | "txnQuery"
  | "txnCategoryIds"
  | "webDateFrom"
  | "webDateTo"
  | "txnAmountMin"
  | "txnAmountMax"
>;

/** Cache the requested view, never its result rows. Edits and refreshes must not
 * discard the rendered batch; distinct queries with equal counts must not alias. */
export function personalLedgerViewIdentity(state: PersonalView) {
  return JSON.stringify([
    state.user.id,
    state.viewMonthKey,
    state.txnBusinessId,
    state.txnOrigin,
    state.txnBusinessPeriod,
    state.mobileTxnScope,
    state.mobileTxnAllDates,
    state.txnQuickType,
    state.txnCategory,
    state.txnQuery,
    [...state.txnCategoryIds].sort(),
    state.webDateFrom,
    state.webDateTo,
    state.txnAmountMin,
    state.txnAmountMax,
  ]);
}
