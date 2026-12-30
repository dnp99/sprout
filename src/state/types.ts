import type { CategorySet } from "@/lib/categories/category-set";
import type { Preferences } from "@/lib/user/preferences";
import type { IncomeSourceInput } from "@/lib/api";
import type { BudgetChange } from "@/lib/budget-plan/history";
import type { BudgetPlanPatch } from "@/lib/budget-plan/validation";
import type { BusinessLedgerState } from "./business-ledger";
import type { GroupSaveResult, GroupState, GroupWriteTarget } from "./groups";
import type { GroupOperation } from "@/lib/groups/validation";
import type { VisualTheme } from "@/lib/appearance";
import type { BankSyncStatus } from "@/lib/bank-sync/dto";
import type { InboxItem } from "@/lib/inbox/dto";
import type {
  BacklogResult,
  BusinessInput,
  CategoryInput,
  EditTransactionInput,
  GoalInput,
  ProfileInput,
  RecurringInput,
  RoundupSweepResult,
} from "@/lib/api";
import type { AppLocale, LocalePref } from "@/lib/locale";
import type { TrendPeriod } from "@/lib/reports";
import type { TrendsView } from "@/lib/trends-page";
import type { SortDir, SortKey } from "@/lib/search";
import type {
  AddMode,
  BudgetSummary,
  Business,
  Category,
  FlowStep,
  Frequency,
  Goal,
  IncomeSource,
  MobileScreen,
  RecurringItem,
  Transaction,
  TxnFilter,
  User,
  WebView,
} from "@/lib/types";

export interface AppState extends GroupState, BusinessLedgerState {
  // Server data (persisted in Neon for the single test user)
  user: User;
  categories: Category[];
  transactions: Transaction[];
  summary: BudgetSummary;
  loaded: boolean;
  /** Set when the data fetch failed after auth — the app shows an error screen. */
  loadError: boolean;
  /** True while the (large) transactions payload is still loading after the
   *  summary has painted the shell — transaction-derived widgets show skeletons. */
  transactionsLoading: boolean;

  // Loaded from /api/summary alongside categories + summary.
  goals: Goal[];
  recurring: RecurringItem[];
  incomeSources: IncomeSource[];
  /** Amounts of the Personal budget that changed, by month. */
  budgetChanges: BudgetChange[];
  businesses: Business[];
  /** The first-run category question is waiting for an answer (see CategorySetup). */
  askCategorySet: boolean;

  // Mobile navigation
  mobileScreen: MobileScreen;
  txnReturnTo: MobileScreen;
  categoryReturnTo: MobileScreen;
  /** The screen the Add flow was opened from, so it returns there (not always
   *  Home) on save/cancel. */
  addReturnTo: MobileScreen;
  selectedCategoryId: string;
  /** The category page shows a parent's own spending, without its subcategories. */
  selectedCategoryOwn: boolean;
  selectedTxnId: string;
  /** The bank account open on the Accounts page; "" = none chosen yet. */
  selectedAccountId: string;
  /** Banks and accounts as last fetched, and for whom. Shared so the sidebar, Settings
   *  and the Accounts page agree (see `useBankSync`). */
  bankSync: { userId: string; status: BankSyncStatus } | null;
  /** The bell's items as last fetched, and for whom (see `useInbox`). */
  inbox: { userId: string; items: InboxItem[] } | null;

  // Add flow (shared by mobile Add screen + web Add modal)
  addMode: AddMode;
  addAmountCents: number;
  addMerchant: string;
  addNote: string;
  /** Optional `YYYY-MM-DD`; blank means today when the transaction is saved. */
  addOccurredAt: string;
  addCategoryId: string;
  /** Income source selected in the shared Add flow; expense and reimbursement
   * adds leave it blank because reimbursements apply to a category instead. */
  addIncomeSourceId: string;
  /** Optional business assignment shared by desktop and mobile Add forms. */
  addBusinessId: string;
  addRecurring: boolean;
  addFrequency: Frequency;
  /** Add-flow write state, shared by desktop modal and mobile screen. */
  addSubmitting: boolean;
  addSaveError: string | null;

  // Transaction filters shared by the phone and desktop layouts (plan 038):
  // resizing between them keeps the same query, categories, amounts and quick type.
  txnQuery: string;
  txnQuickType: TxnFilter;
  mobileTxnScope: "all" | "expense" | "income";
  txnCategoryIds: string[];
  mobileTxnAllDates: boolean;
  searchDateFrom: string;
  searchDateTo: string;
  txnAmountMin: string;
  txnAmountMax: string;

  /** Category-id filter shared by the web + mobile Transactions views, or "all".
   *  Set when you tap a category on the dashboard to see just its transactions. */
  txnCategory: string;
  txnBusinessId: string;
  /** Which bank, or none, records came from (`src/lib/transactions/origin.ts`). */
  txnOrigin: string;
  txnBusinessPeriod: "month" | "all";

  // Web
  webView: WebView;
  webAddOpen: boolean;
  /** Direct category-creation modal opened from the desktop Budget header. */
  webAddCategoryOpen: boolean;
  /** The all-in-one "Edit budget" modal (opened from the Budget tab, the Home
   *  checklist, and the empty safe-to-spend tile). */
  webEditBudgetOpen: boolean;
  /** Category the budget editor should open at, from a row's "Set budget". */
  budgetFocusId: string | null;
  /** Opens the goal composer from outside the Goals view (the mobile Budget/Goals
   *  header hosts the "New goal" action so the tabs don't shift between tabs). */
  goalComposerOpen: boolean;
  webUserMenuOpen: boolean;
  webTxnType: TxnFilter;
  webSortKey: SortKey;
  webSortDir: SortDir;
  // Advanced (popover) filters on the Transactions table. Dates are ISO
  // "YYYY-MM-DD"; amounts are raw dollar strings parsed to cents when filtering.
  webDateFrom: string;
  /** The list follows the header month unless the reader picks All dates in Filters. */
  webTxnSelectedMonth: boolean;
  webDateTo: string;
  webBudgets: Record<string, number>;
  // Transaction id being edited in the web edit modal, or null when closed.
  webEditTxnId: string | null;
  // The Personal purchase being moved to a group, on either surface.
  groupMoveTxn: Transaction | null;
  // Selected month on the Trends view ("2026-06"); "" = use the default month.
  // Used when drilling the Trends "month" period into a specific month.
  trendMonthKey: string;
  // Selected reporting period on the Trends view (this month / 6m / 12m / YTD).
  trendPeriod: TrendPeriod;
  // Which half of Trends leads the page: spending (default) or income.
  trendSide: TrendsView;
  // Shared Personal month for Overview, Transactions, Budget and Bills.
  // New sessions start in the current month; an explicit empty key retains
  // the existing latest-data fallback used by legacy callers.
  viewMonthKey: string;

  /** Independent palette preference, stored on this browser. */
  visualTheme: VisualTheme;

  /** Theme preference: "system" (default) follows the device's
   *  prefers-color-scheme live; "light"/"dark" pin it. Persisted to
   *  localStorage; a no-FOUC script in layout.tsx sets the initial class. */
  editedHighlight: boolean;
  /** Device preference: show a daily note on Personal Home. */
  homeNotes: boolean;
  /** Device preference: bank balances show as dots until the eye is pressed. */
  balancesHidden: boolean;
  themePref: "system" | "light" | "dark";
  /** The resolved active theme (derived from `themePref` + the OS), applied to
   *  <html> as the `.dark` class. */
  theme: "light" | "dark";

  /** Language preference (plan 013). This device's copy is the `sprout-locale-pref`
   *  cookie, which follows the account's (`user.language`); the localized layout seeds both values per request so hydration
   *  matches what the server rendered. "system" follows Accept-Language. */
  localePref: LocalePref;
  /** The request-resolved locale the UI is currently rendered in. */
  locale: AppLocale;

  // Auth gate state. Post-signup setup happens in-app (Home activation), so the
  // gate itself is just signup/login now — see plans/007.
  flowStep: FlowStep;
}

/** Actions + async thunks. Colocated with state in the Zustand store, so adding
 *  one is a single edit (no separate context value / deps array to keep in sync). */
export interface AppActions {
  /** Lock the local session and invalidate in-flight financial reads, preserving device preferences. */
  clearSessionState: () => void;
  setEditedHighlight: (enabled: boolean) => void;
  setHomeNotes: (enabled: boolean) => void;
  setBalancesHidden: (hidden: boolean) => void;
  set: (patch: Partial<AppState>) => void;
  goMobile: (screen: MobileScreen) => void;
  openCategory: (id: string, own?: boolean) => void;
  openTransaction: (id: string) => void;
  pressKey: (key: string) => void;
  /** Resolves to the saved record, or false when nothing was saved. */
  commitAdd: (options?: { preserveNavigation: boolean }) => Promise<Transaction | false>;
  resetAdd: () => void;
  toggleRecurring: (id: string) => void;
  /** Create an exact linked transaction for a scheduled bill/income occurrence. */
  markRecurringPaid: (id: string, dueDate: string) => Promise<void>;
  updateTransaction: (id: string, input: EditTransactionInput) => Promise<void>;
  setTransactionCategory: (
    id: string,
    categoryId: string | null,
    applyToMerchant?: boolean,
  ) => Promise<void>;
  bulkCategorize: (ids: string[], categoryId: string | null) => Promise<number>;
  bulkSetIncomeSource: (ids: string[], incomeSourceId: string | null) => Promise<number>;
  bulkExclude: (ids: string[]) => Promise<number>;
  bulkInclude: (ids: string[]) => Promise<number>;
  bulkDelete: (ids: string[]) => Promise<number>;
  deleteTransaction: (id: string) => Promise<void>;
  /** Save the group expenses that replace these Personal purchases. */
  moveToGroup: (
    ids: string[],
    operation: GroupOperation,
    group: GroupWriteTarget,
  ) => Promise<GroupSaveResult>;
  updateProfile: (input: ProfileInput) => Promise<void>;
  /** Show appearance choices at once and save them to the account; a failed save goes back
   *  and rejects. */
  savePreferences: (choice: Preferences) => Promise<void>;
  acknowledgeRelease: (version: number) => Promise<void>;
  saveGoal: (input: GoalInput, id?: string) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  /** Answer the first-run question; rejects until the ledger shows the new categories. */
  chooseCategorySet: (set: CategorySet) => Promise<void>;
  sweepRoundups: () => Promise<RoundupSweepResult>;
  saveRecurring: (input: RecurringInput, id?: string) => Promise<void>;
  removeRecurring: (id: string) => Promise<void>;
  /** Returns the category's id, so a new one can be used right away. */
  saveCategory: (input: CategoryInput, id?: string) => Promise<string>;
  removeCategory: (id: string) => Promise<void>;
  saveIncomeSource: (input: IncomeSourceInput, id?: string) => Promise<string>;
  removeIncomeSource: (id: string) => Promise<void>;
  saveBusiness: (input: BusinessInput, id?: string) => Promise<void>;
  removeBusiness: (id: string) => Promise<void>;
  categorizeBacklog: () => Promise<BacklogResult>;
  /** Save the edited plan from `month` onward in one request; rejects if nothing was saved. */
  saveBudgetPlan: (plan: BudgetPlanPatch, month: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  /** One-time auth check on mount; internal (called by StoreProvider). */
  bootstrap: () => Promise<void>;
}

export type AppStore = AppState & AppActions;
