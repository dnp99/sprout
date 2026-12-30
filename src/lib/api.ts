import type { EarlierAnswer, MerchantRule } from "@/lib/rules/history";
import type { Preferences } from "@/lib/user/preferences";
import { localCalendarDate } from "@/lib/calendar";
import type { BudgetChange } from "@/lib/budget-plan/history";
import type { BudgetPlanPatch } from "@/lib/budget-plan/validation";
import type {
  BudgetSummary,
  Business,
  Cadence,
  Category,
  Goal,
  IncomeSource,
  RecurringItem,
  Transaction,
  User,
} from "./types";
import type { TxnKind } from "./import/types";

/** Calls to the authenticated same-origin API. Financial reads bypass HTTP caches. */
export class ApiResponseError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** `fetch` with a hard timeout via AbortController. A hanging request rejects
 *  (AbortError) instead of pending forever — used on the boot path so a slow or
 *  unreachable API can never trap the app on the loading splash. Default 8s. */
export async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init?.signal?.aborted) abort();
  init?.signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeoutMs);
  try {
    return await fetch(url, { cache: "no-store", ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener("abort", abort);
  }
}

/** Everything except transactions — the light, fast payload that paints the
 *  dashboard shell (budget hero, goals, bills, category budgets). */
export interface SummaryData {
  user: User;
  categories: Category[];
  summary: BudgetSummary;
  goals: Goal[];
  recurring: RecurringItem[];
  incomeSources: IncomeSource[];
  budgetChanges: BudgetChange[];
  businesses: Business[];
  /** First run: ask how detailed the categories should be before showing the ledger. */
  askCategorySet: boolean;
}

/** Phase 1 of the two-phase load: the fast summary payload. Time-boxed so a
 *  hanging summary can't stall the boot (it surfaces the error screen instead). */
export async function fetchSummary(signal?: AbortSignal): Promise<SummaryData> {
  const res = await fetchWithTimeout(`/api/summary?today=${localCalendarDate()}`, { signal });
  if (!res.ok) throw new ApiResponseError(res.status, `Summary API error (${res.status})`);
  const body = await res.json();
  return {
    user: body.user,
    categories: body.categories,
    summary: body.summary,
    goals: body.goals ?? [],
    recurring: body.recurring ?? [],
    incomeSources: body.incomeSources ?? [],
    budgetChanges: body.budgetChanges ?? [],
    businesses: body.businesses ?? [],
    askCategorySet: body.askCategorySet ?? false,
  };
}

/** Phase 2: the (potentially large) transaction set, loaded in the background. */
export async function fetchTransactions(signal?: AbortSignal): Promise<Transaction[]> {
  const res = await fetch("/api/transactions", { cache: "no-store", signal });
  if (!res.ok) throw new ApiResponseError(res.status, `Transactions API error (${res.status})`);
  return (await res.json()).transactions;
}

export interface SavedCategoryRules {
  rules: MerchantRule[];
  /** Answers older versions saved automatically. */
  earlier: EarlierAnswer[];
}

/** Personal's categorization rules, for filling a category while adding. */
export async function fetchCategoryRules(signal?: AbortSignal): Promise<SavedCategoryRules> {
  const res = await fetch("/api/rules", { cache: "no-store", signal });
  if (!res.ok) throw new ApiResponseError(res.status, `Rules API error (${res.status})`);
  return res.json();
}

export interface NewTransactionInput {
  merchant: string;
  note?: string | null;
  amountCents: number;
  categoryId: string | null;
  incomeSourceId?: string | null;
  businessId?: string | null;
  /** Manual add type; reimbursements are positive category-linked rows. */
  kind?: TxnKind;
  /** Optional local calendar date; the server normalizes it to UTC noon. */
  occurredAt?: string;
}

/** Persist a new transaction and return the created row. */
export async function postTransaction(input: NewTransactionInput): Promise<Transaction> {
  const res = await fetch("/api/transactions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`Failed to create transaction (${res.status})`);
  return (await res.json()).transaction;
}

export interface EditTransactionInput {
  merchant: string;
  amountCents: number;
  categoryId: string | null;
  incomeSourceId: string | null;
  /** Omit to preserve an existing business assignment. */
  businessId?: string | null;
  kind: TxnKind;
  note: string | null;
  excludeFromBudget: boolean;
  /** New date (ISO / "YYYY-MM-DD"). Omit to keep the existing date. */
  occurredAt?: string;
  /** Also apply this category to every transaction from the same merchant
   *  (past) and cache a rule for future imports. */
  applyToMerchant?: boolean;
}

/** Update an existing transaction. */
export async function patchTransaction(
  id: string,
  input: EditTransactionInput,
): Promise<Transaction> {
  const res = await fetch(`/api/transactions/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to update transaction.");
  }
  return (await res.json()).transaction;
}

/** Delete a transaction. */
export async function deleteTransaction(id: string): Promise<void> {
  const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to delete transaction.");
  }
}

/** Bulk-assign a category (or null to clear) to many transactions. Returns the
 *  number of rows updated. */
export async function bulkCategorizeApi(ids: string[], categoryId: string | null): Promise<number> {
  const res = await fetch("/api/transactions/categorize", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, categoryId }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't categorize.");
  }
  return (await res.json()).count;
}

/** Bulk-assign an income source (or null to clear). Expenses are ignored server-side. */
export async function bulkSetIncomeSourceApi(
  ids: string[],
  incomeSourceId: string | null,
): Promise<number> {
  const res = await fetch("/api/transactions/income-source", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, incomeSourceId }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't set income source.");
  }
  return (await res.json()).count;
}

/** Bulk-delete transactions. Returns the number of rows deleted. */
export async function bulkDeleteApi(ids: string[]): Promise<number> {
  const res = await fetch("/api/transactions/delete", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't delete.");
  }
  return (await res.json()).count;
}

/** Exclude many transactions from budget/cash-flow totals without deleting them. */
export async function bulkExcludeApi(ids: string[]): Promise<number> {
  const res = await fetch("/api/transactions/exclude", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't exclude transactions.");
  }
  return (await res.json()).count;
}

/** Restore many transactions to budget and cash-flow totals. */
export async function bulkIncludeApi(ids: string[]): Promise<number> {
  const res = await fetch("/api/transactions/exclude", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, exclude: false }),
  });
  if (!res.ok)
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't include transactions.");
  return (await res.json()).count;
}

export interface ProfileInput {
  name: string;
  currency: string;
  budgetCycle: User["budgetCycle"];
  budgetPoolCents?: number;
  personalEmoji?: string | null;
}

async function patchMe(body: Record<string, unknown>): Promise<User> {
  const res = await fetch("/api/auth/me", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to update profile.");
  }
  return (await res.json()).user;
}

/** Update the signed-in user's profile. */
export const updateProfile = (input: ProfileInput) => patchMe({ ...input });

/** Save appearance choices for the signed-in account. */
export const savePreferencesApi = (choice: Preferences) => patchMe({ ...choice });

/** Acknowledge a curated release for the signed-in account, without editing profile fields. */
export const acknowledgeReleaseApi = (version: number) => patchMe({ whatsNewSeenVersion: version });

async function sendJson(url: string, method: string, body?: unknown): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Request failed.");
  }
  return res;
}
const writeJson = async (...request: Parameters<typeof sendJson>): Promise<void> => {
  await sendJson(...request);
};

/** Save the monthly plan's changed amounts in one all-or-nothing request. */
export const saveBudgetPlanApi = (plan: BudgetPlanPatch, month: string) =>
  writeJson("/api/budget", "PATCH", { ...plan, month });

export interface GoalInput {
  name: string;
  emoji: string;
  color: string;
  targetCents: number;
  savedCents: number;
  targetDate: string | null;
  isRoundupTarget: boolean;
}

export const createGoal = (input: GoalInput) => writeJson("/api/goals", "POST", input);
export const updateGoalApi = (id: string, input: GoalInput) =>
  writeJson(`/api/goals/${id}`, "PATCH", input);
export const deleteGoalApi = (id: string) => writeJson(`/api/goals/${id}`, "DELETE");

export interface IncomeSourceInput {
  name: string;
  emoji: string;
  expectedMonthlyCents: number;
  /** Expected income counts from this month onward; without one, from now. */
  month?: string;
}

export async function createIncomeSourceApi(input: IncomeSourceInput): Promise<IncomeSource> {
  const res = await fetch("/api/income-sources", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't add income source.");
  }
  return (await res.json()).incomeSource;
}

export async function updateIncomeSourceApi(
  id: string,
  input: IncomeSourceInput,
): Promise<IncomeSource> {
  const res = await fetch(`/api/income-sources/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't update income source.");
  }
  return (await res.json()).incomeSource;
}

export const deleteIncomeSourceApi = (id: string) =>
  writeJson(`/api/income-sources/${id}`, "DELETE");

export interface BusinessInput {
  name: string;
  emoji: string;
  color: string;
}

/** Create a reusable business label for income and expense transactions. */
export async function createBusinessApi(input: BusinessInput): Promise<Business> {
  const res = await fetch("/api/businesses", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't add business.");
  }
  return (await res.json()).business;
}

/** Update one business label. */
export async function updateBusinessApi(id: string, input: BusinessInput): Promise<Business> {
  const res = await fetch(`/api/businesses/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't update business.");
  }
  return (await res.json()).business;
}

/** Deleting a business clears its assignment from existing transactions. */
export const deleteBusinessApi = (id: string) => writeJson(`/api/businesses/${id}`, "DELETE");

export interface RoundupSweepResult {
  sweptCents: number;
  goalId: string | null;
}

/** Sweep available round-ups into the designated goal. */
export async function sweepRoundupsApi(): Promise<RoundupSweepResult> {
  const res = await fetch("/api/goals/roundups/sweep", { method: "POST" });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't sweep round-ups.");
  }
  return (await res.json()).result;
}

export interface RecurringInput {
  name: string;
  emoji: string;
  amountCents: number;
  cadence: Cadence;
  dayOfMonth: number;
  dayOfWeek: number | null;
  monthOfYear: number | null;
  paused: boolean;
  categoryId: string | null;
}

export const createRecurring = (input: RecurringInput) =>
  writeJson("/api/recurring", "POST", input);
export const updateRecurringApi = (id: string, input: RecurringInput) =>
  writeJson(`/api/recurring/${id}`, "PATCH", input);
export const deleteRecurringApi = (id: string) => writeJson(`/api/recurring/${id}`, "DELETE");

/** Record a manual recurring completion as a real, exactly-linked transaction. */
export async function markRecurringPaidApi(id: string, dueDate: string): Promise<Transaction> {
  const res = await fetch(`/api/recurring/${id}/mark-paid`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ dueDate }),
  });
  if (!res.ok) {
    throw new Error(
      (await res.json().catch(() => ({}))).error ?? "Couldn't mark recurring item paid.",
    );
  }
  return (await res.json()).transaction;
}

export interface CategoryInput {
  name: string;
  emoji: string;
  color: string;
  /** The budget from `month` onward; without one, from now. */
  monthlyBudgetCents: number;
  month?: string;
  budgetGroup: "fixed" | "flexible" | null;
}

export interface BacklogResult {
  /** Distinct merchant patterns considered. */
  patterns: number;
  /** Patterns resolved to a category (cached rule or AI). */
  resolved: number;
  /** Transactions given a category. */
  applied: number;
}

/** Run AI categorization over the uncategorized backlog. Throws with the
 *  server's message (e.g. no API key) on failure. */
export async function categorizeBacklogApi(): Promise<BacklogResult> {
  const res = await fetch("/api/transactions/categorize-backlog", { method: "POST" });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't categorize backlog.");
  }
  return (await res.json()).result;
}

/** Returns the new category's id. */
export const createCategoryApi = async (input: CategoryInput): Promise<string> =>
  (await (await sendJson("/api/categories", "POST", input)).json()).category.id;
export const updateCategoryApi = (id: string, input: CategoryInput) =>
  writeJson(`/api/categories/${id}`, "PATCH", input);
export const deleteCategoryApi = (id: string) => writeJson(`/api/categories/${id}`, "DELETE");

// --- Ingest tokens (Connected apps: Siri Shortcut / scripts) — plan 008 -------

/** A token as shown in the management list (never the raw token or its hash). */
export interface ApiTokenSummary {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

/** The one-time create response — `token` is the raw secret, shown once. */
export interface CreatedApiToken {
  id: string;
  token: string;
  prefix: string;
}

export async function fetchApiTokens(): Promise<ApiTokenSummary[]> {
  const res = await fetch("/api/tokens");
  if (!res.ok) throw new Error(`Tokens API error (${res.status})`);
  return (await res.json()).tokens;
}

export async function createApiTokenReq(name: string): Promise<CreatedApiToken> {
  const res = await fetch("/api/tokens", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't create token.");
  }
  return (await res.json()).token;
}

export const revokeApiTokenReq = (id: string) => writeJson(`/api/tokens/${id}`, "DELETE");

/** A one-time WhatsApp link code + the number to text it to. */
export interface WhatsappLink {
  code: string;
  number: string | null;
}

export async function createWhatsappLinkReq(): Promise<WhatsappLink> {
  const res = await fetch("/api/channels/whatsapp/link", { method: "POST" });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't create a link code.");
  }
  return res.json();
}

/** Whether the user's WhatsApp is linked, with a masked hint + last-used time. */
export interface WhatsappStatus {
  connected: boolean;
  phoneMasked?: string;
  linkedAt?: string | null;
  lastUsedAt?: string | null;
}

export async function fetchWhatsappStatus(): Promise<WhatsappStatus> {
  const res = await fetch("/api/channels/whatsapp");
  if (!res.ok) throw new Error(`WhatsApp status error (${res.status})`);
  return res.json();
}

/** Unlink the user's WhatsApp number. */
export async function disconnectWhatsappReq(): Promise<void> {
  const res = await fetch("/api/channels/whatsapp", { method: "DELETE" });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't disconnect WhatsApp.");
  }
}
