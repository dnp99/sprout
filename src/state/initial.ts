import { localCalendarDate } from "@/lib/calendar";
import { DEFAULT_VISUAL_THEME } from "@/lib/appearance";
import type { BudgetSummary, User } from "@/lib/types";
import type { AppState } from "./types";

const emptySummary: BudgetSummary = {
  safeToSpendCents: 0,
  spentCents: 0,
  budgetCents: 0,
  allocatedCents: 0,
  unallocatedCents: 0,
  incomeCents: 0,
  savedCents: 0,
  daysLeft: 0,
  monthLabel: "",
};

// Placeholder before the real user loads; never rendered (the app is gated on
// the auth flow until data arrives).
const emptyUser: User = {
  id: "",
  name: "",
  greetingName: "",
  email: "",
  currency: "CAD",
  budgetCycle: "monthly",
  budgetPoolCents: 0,
};

/** Fresh state for a new store instance. */
export const initialState = (): Omit<
  AppState,
  keyof import("./groups").GroupState | keyof import("./business-ledger").BusinessLedgerState
> => ({
  user: emptyUser,
  categories: [],
  transactions: [],
  summary: emptySummary,
  loaded: false,
  loadError: false,
  transactionsLoading: false,
  goals: [],
  recurring: [],
  incomeSources: [],
  businesses: [],
  mobileScreen: "home",
  txnReturnTo: "history",
  categoryReturnTo: "categories",
  addReturnTo: "home",
  selectedCategoryId: "",
  selectedTxnId: "",
  addMode: "expense",
  addAmountCents: 0,
  addMerchant: "",
  addNote: "",
  addOccurredAt: "",
  addCategoryId: "",
  addIncomeSourceId: "",
  addBusinessId: "",
  addRecurring: false,
  addFrequency: "Monthly",
  addSubmitting: false,
  addSaveError: null,
  txnQuery: "",
  txnQuickType: "all",
  mobileTxnScope: "all",
  txnCategoryIds: [],
  mobileTxnAllDates: false,
  searchDateFrom: "",
  searchDateTo: "",
  txnAmountMin: "",
  txnAmountMax: "",
  webView: "overview",
  webAddOpen: false,
  webAddCategoryOpen: false,
  webEditBudgetOpen: false,
  budgetFocusId: null,
  goalComposerOpen: false,
  webUserMenuOpen: false,
  webTxnType: "all",
  txnCategory: "all",
  txnBusinessId: "all",
  txnBusinessPeriod: "all",
  webSortKey: "date",
  webSortDir: "desc",
  webDateFrom: "",
  webTxnSelectedMonth: false,
  webDateTo: "",
  webBudgets: {},
  webEditTxnId: null,
  trendMonthKey: "",
  trendPeriod: "month",
  trendSide: "spending",
  viewMonthKey: localCalendarDate().slice(0, 7),
  // SSR defaults; reconciled to localStorage/OS by StoreProvider on mount.
  visualTheme: DEFAULT_VISUAL_THEME,
  editedHighlight: true,
  themePref: "system",
  theme: "light",
  // Overridden per request by StoreProvider's initialLocale props (plan 013).
  localePref: "system",
  locale: "en-CA",
  flowStep: "booting",
});
