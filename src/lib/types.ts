import type { Preferences } from "@/lib/user/preferences";
import type { TransactionGroupLink } from "@/lib/group-personal/dto";
/** App-facing types. Money is signed integer cents everywhere (negative =
 *  expense, positive = income); only `formatMoney` renders it. */

export interface User extends Preferences {
  id: string;
  name: string;
  greetingName: string;
  email: string;
  currency: string;
  budgetCycle: "monthly" | "weekly" | "biweekly";
  /** Monthly budget pool to allocate across categories, in cents. */
  budgetPoolCents: number;
  /** Icon of the Personal space; null or absent shows the default. */
  personalEmoji?: string | null;
  /** Account-scoped release acknowledgement; legacy in-memory users default to zero. */
  whatsNewSeenVersion?: number;
}

export interface Category {
  parentId?: string | null;
  sortOrder?: number;
  id: string;
  name: string;
  emoji: string;
  /** Hex accent for the progress bar / icon. */
  color: string;
  monthlyBudgetCents: number;
  /** Explicit Budget/Cash Flow group; null uses the legacy inferred grouping. */
  budgetGroup?: BudgetGroupPreference | null;
  /** Spent so far this cycle, in cents (derived). */
  spentCents: number;
}

export type BudgetGroupPreference = "fixed" | "flexible";

export interface IncomeSource {
  id: string;
  name: string;
  emoji: string;
  /** Planned income from this source for one month, in cents. */
  expectedMonthlyCents: number;
  sortOrder: number;
}

/** A profit-and-loss grouping that can be assigned to income or expenses. */
export interface Business {
  id: string;
  name: string;
  emoji: string;
  color: string;
  sortOrder: number;
  /** Every transaction with this label, of any date. Listed businesses only. */
  transactionCount?: number;
}

export interface Transaction {
  id: string;
  merchant: string;
  emoji: string;
  categoryId: string | null;
  /** Exact recurring schedule link when this row completes an occurrence. */
  recurringItemId?: string | null;
  categoryName: string;
  /** Distinguishes repayments from earned income while preserving signed cents.
   * Optional for legacy in-memory fixtures; server DTOs always provide it. */
  kind?: "expense" | "income" | "reimbursement" | "transfer" | "payment";
  incomeSourceId?: string | null;
  incomeSourceName?: string | null;
  businessId?: string | null;
  businessName?: string | null;
  businessEmoji?: string | null;
  businessColor?: string | null;
  /** Signed cents: negative = expense, positive = income or reimbursement. */
  amountCents: number;
  note?: string | null;
  method: string;
  status: "posted" | "pending";
  /** Human label: "Today", "Yesterday", "Jun 12". */
  /** @deprecated Server-formatted English. Format `occurredAt` client-side via
   *  useFormatters().txnDate instead (plan 013 §C); removed once the mobile
   *  keypad flows stop reading it. */
  dateLabel: string;
  /** Longer label for detail view: "Today · 9:24 AM". */
  timeLabel?: string;
  occurredAt: string;
  /** Actual creation timestamp, independent of the reporting date. */
  createdAt?: string;
  isIncome: boolean;
  /** Internal move (transfer / card or loan payment) — excluded from budget and
   *  trend spending math. Optional; treated as false when absent. */
  excludeFromBudget?: boolean;
  /** True once this row's spare change has been swept into a goal (round-ups),
   *  so it's excluded from the "available to sweep" total. */
  roundupSwept?: boolean;
  /** Plan 036: present when this row is the member's own share of a group expense. */
  groupLink?: TransactionGroupLink;
  /** The bank account that reported it. Set only when bank sync added this row or
   *  matched it to one the person entered. */
  bankAccount?: { id: string; name: string; mask: string | null };
}

export interface Goal {
  id: string;
  name: string;
  emoji: string;
  savedCents: number;
  targetCents: number;
  /** "Dec 2026" or a status like "Almost there!". */
  targetLabel: string;
  /** ISO date "YYYY-MM-DD" of the target, or null. Used to pre-fill the editor. */
  targetDate: string | null;
  /** Progress-bar accent. */
  color: string;
  /** This goal is the destination for round-up sweeps (at most one per user). */
  isRoundupTarget: boolean;
}

export type Cadence = "monthly" | "weekly" | "yearly";

export interface RecurringItem {
  id: string;
  name: string;
  emoji: string;
  /** Signed cents. */
  amountCents: number;
  cadence: Cadence;
  /** Day of the month (1–31). Anchor for monthly + yearly; unused for weekly. */
  dayOfMonth: number;
  /** Day of week (0=Sun..6=Sat). Anchor for weekly; null otherwise. */
  dayOfWeek: number | null;
  /** Month of year (1–12). Anchor for yearly (with dayOfMonth); null otherwise. */
  monthOfYear: number | null;
  /** Optional linked category (expenses); null for income / uncategorized. */
  categoryId: string | null;
  /** "Monthly · 1st" / "Weekly · Tuesdays" / "Yearly · Mar 15". */
  frequencyLabel: string;
  paused: boolean;
  isIncome: boolean;
}

export interface UpcomingBill {
  id: string;
  name: string;
  emoji: string;
  /** "in 3 days". */
  dueLabel: string;
  amountCents: number;
  /** Due soon → highlight the label. */
  urgent: boolean;
}

export interface BudgetSummary {
  safeToSpendCents: number;
  spentCents: number;
  /** Total monthly budget (the user's pool) — source of truth for safe-to-spend. */
  budgetCents: number;
  /** Sum of per-category budget allocations. */
  allocatedCents: number;
  /** budgetCents − allocatedCents; negative when the pool is over-allocated. */
  unallocatedCents: number;
  incomeCents: number;
  /** Net cash flow for the month (income − spent); can be negative. */
  savedCents: number;
  daysLeft: number;
  /** "June 2026". */
  monthLabel: string;
}

/** One point in the 6-month spending trend. */
export interface TrendPoint {
  label: string;
  /** Bar height as a 0–100 percentage of the tallest reference (spend/budget). */
  heightPercent: number;
  current?: boolean;
  /** Spent more than the monthly budget this month (drives alert coloring). */
  over?: boolean;
  /** For the in-progress current month: the paced full-month estimate as a
   *  0–100 percentage, drawn as a faint cap above the actual-so-far bar. */
  projectedPercent?: number;
}

export interface TopMover {
  name: string;
  emoji: string;
  deltaCents: number;
}

/** Mobile navigation. The tab bar keys map to primary screens; other screens
 *  are pushed on top. The "+" opens the Add screen. */
export type MobileScreen =
  | "home"
  | "categories"
  | "catDetail"
  | "addCat"
  | "budget"
  | "settings"
  | "search"
  | "trends"
  | "goals"
  | "bills"
  | "addBill"
  | "recurring"
  | "history"
  | "accounts"
  | "accountDetail"
  | "txnDetail"
  | "import"
  | "connectedApps"
  | "security"
  | "rules"
  | "add";

export type TabKey = "home" | "categories" | "goals" | "bills";

export type WebView =
  | "overview"
  | "transactions"
  | "accounts"
  | "categories"
  | "trends"
  | "goals"
  | "bills"
  | "import"
  | "settings";

/** Modes available in the manual add flow. A reimbursement is positive cash
 * tied to an expense category, rather than earned income. */
export type AddMode = "expense" | "income" | "reimbursement";
export type Frequency = "Weekly" | "Monthly" | "Yearly";
export type TxnFilter =
  "all" | "expense" | "income" | "reimbursement" | "uncategorized" | "excluded";

/** Auth gate state. "done" = authenticated, app visible. "booting" = initial
 *  auth check in flight (show a splash, not the login gate). Post-signup setup
 *  moved to in-app Home activation, so the gate is just signup/login — plans/007. */
export type FlowStep = "booting" | "signup" | "login" | "done";
