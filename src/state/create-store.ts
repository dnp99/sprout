"use client";

import { initialAuthStep } from "@/lib/auth/entry";
import { passwordRequestError } from "@/lib/auth/passwordError";
import { transactionRequiredIssues } from "@/lib/transactions/requirements";
import { appendAmountKey } from "@/lib/amount-entry";
import { localCalendarDate } from "@/lib/calendar";
import { persistEditedHighlight } from "@/lib/edited-highlight";
import { persistBalancesHidden } from "@/lib/hidden-balances";
import { persistHomeNotes } from "@/lib/home-notes/storage";

import { createStore, type StoreApi } from "zustand/vanilla";
import {
  acknowledgeReleaseApi,
  categorizeBacklogApi,
  sweepRoundupsApi,
  createCategoryApi,
  createBusinessApi,
  deleteBusinessApi,
  updateBusinessApi,
  updateCategoryApi,
  deleteCategoryApi,
  saveBudgetPlanApi,
  createGoal as apiCreateGoal,
  createRecurring as apiCreateRecurring,
  deleteGoalApi,
  deleteRecurringApi,
  deleteTransaction as apiDeleteTransaction,
  bulkCategorizeApi,
  bulkSetIncomeSourceApi,
  bulkExcludeApi,
  bulkIncludeApi,
  bulkDeleteApi,
  updateGoalApi,
  updateRecurringApi,
  markRecurringPaidApi,
  updateProfile as apiUpdateProfile,
  patchTransaction,
  fetchWithTimeout,
  postTransaction,
} from "@/lib/api";
import { initAnalytics, identifyUser, trackEvent, resetAnalytics } from "@/lib/analytics";
import { toRecurringInput } from "@/lib/recurring/input";
import { reconcileTransactionPatch } from "@/lib/transactions/reconcile";
import {
  applyTheme,
  resolveTheme,
  persistPref,
  applyVisualTheme,
  persistVisualTheme,
} from "@/lib/appearance";
import { createPersonalLoader } from "./personal-loader";
import { createTransactionRemover } from "./remove-transactions";
import { businessLedgerSlice } from "./business-ledger";
import { groupSlice } from "./groups";
import { incomeSourceActions } from "./income-sources";
import { initialState } from "./initial";
import type { AppState, AppStore } from "./types";

type AppStoreApi = StoreApi<AppStore>;

/** Build a fresh store instance. Per-provider (one per request on the server) so
 *  there's no cross-request state bleed. `set` merges shallowly (Zustand default),
 *  and `get()` gives the always-current snapshot inside async thunks/timers —
 *  which is why no `stateRef` mirror is needed anymore. `seed` lets the localized
 *  layout inject the request-resolved locale so SSR + hydration agree (plan 013). */
export function createAppStore(seed?: Partial<AppState>): AppStoreApi {
  return createStore<AppStore>()((set, get) => {
    const deleted = new Set<string>();
    const personal = createPersonalLoader(set, get, deleted);
    const load = personal.load;
    const removeTransactions = createTransactionRemover(set, get, load, deleted);

    return {
      ...initialState(),
      ...groupSlice(set, get),
      ...incomeSourceActions(set, get, load),
      ...businessLedgerSlice(set, get, deleted),
      ...seed,

      set: (patch) => set(patch),
      setEditedHighlight: (enabled) => {
        set({ editedHighlight: enabled });
        persistEditedHighlight(enabled);
      },
      setHomeNotes: (enabled) => {
        set({ homeNotes: enabled });
        persistHomeNotes(enabled);
      },
      setBalancesHidden: (hidden) => {
        set({ balancesHidden: hidden });
        persistBalancesHidden(hidden);
      },
      setThemePref: (pref) => {
        const resolved = resolveTheme(pref);
        set({ themePref: pref, theme: resolved });
        applyTheme(resolved);
        persistPref(pref);
      },
      setVisualTheme: (visualTheme) => {
        set({ visualTheme });
        applyVisualTheme(visualTheme);
        persistVisualTheme(visualTheme);
      },
      goMobile: (screen) =>
        set((prev) =>
          // Remember where the Add flow was launched from so it returns there.
          screen === "add" && prev.mobileScreen !== "add"
            ? { mobileScreen: screen, addReturnTo: prev.mobileScreen }
            : { mobileScreen: screen },
        ),
      openCategory: (id) =>
        set((previous) => ({
          selectedCategoryId: id,
          mobileScreen: "catDetail",
          categoryReturnTo:
            previous.mobileScreen === "catDetail"
              ? previous.categoryReturnTo
              : previous.mobileScreen,
        })),
      // Keep Home, search and category context mounted behind a record editor.
      openTransaction: (id) =>
        set((previous) => ({
          selectedTxnId: id,
          mobileScreen: "txnDetail",
          txnReturnTo:
            previous.mobileScreen === "txnDetail" ? previous.txnReturnTo : previous.mobileScreen,
        })),
      resetAdd: () =>
        set({
          addAmountCents: 0,
          addMerchant: "",
          addNote: "",
          addCategoryId: "",
          addOccurredAt: "",
          addRecurring: false,
          addMode: "expense",
          addIncomeSourceId: "",
          addBusinessId: "",
          addSubmitting: false,
          addSaveError: null,
        }),

      pressKey: (key) =>
        set((prev) => {
          const amount = appendAmountKey(prev.addAmountCents, key);
          return amount === prev.addAmountCents ? prev : { addAmountCents: amount };
        }),

      commitAdd: async (options) => {
        const prev = get();
        if (prev.addSubmitting) return false;
        const magnitude = prev.addAmountCents;
        const merchant = prev.addMerchant.trim();
        // Use the same required-field policy as Group forms and both APIs.
        const isIncome = prev.addMode === "income";
        const categoryId = isIncome ? null : prev.addCategoryId;
        if (
          !merchant ||
          transactionRequiredIssues({ amountCents: magnitude, categoryId, income: isIncome }).length
        )
          return false;
        const incomeSourceId = isIncome ? prev.addIncomeSourceId || null : null;
        const wasFirst = prev.transactions.length === 0;
        set({ addSubmitting: true, addSaveError: null });

        try {
          const transaction = await postTransaction({
            merchant,
            note: prev.addNote || null,
            amountCents: isIncome || prev.addMode === "reimbursement" ? magnitude : -magnitude,
            categoryId,
            incomeSourceId,
            businessId: prev.addBusinessId || null,
            kind: prev.addMode,
            // The form shows today until a date is picked. Send that day: left out,
            // the server stamps its UTC moment, which is tomorrow in the evening.
            occurredAt: prev.addOccurredAt || localCalendarDate(),
          });
          // The POST already returns the canonical DTO, so surface it now
          // instead of making the user wait for the background list refresh.
          set((current) => ({
            transactions: [
              transaction,
              ...current.transactions.filter((entry) => entry.id !== transaction.id),
            ],
            selectedTxnId: current.selectedTxnId || transaction.id,
            addAmountCents: 0,
            addMerchant: "",
            addNote: "",
            addOccurredAt: "",
            addIncomeSourceId: "",
            addBusinessId: "",
            addRecurring: false,
            addSubmitting: false,
            // A Personal save can originate inside a Group composer.
            ...(!options?.preserveNavigation && {
              mobileScreen: prev.addReturnTo,
              webAddOpen: false,
            }),
          }));
          // Refresh the summary/categories and reconcile with the full server
          // list without delaying the newly created row in the UI.
          void load();
          // Funnel step. `mode` (expense/income/reimbursement) + `first` are the only props —
          // never the amount or merchant. See docs/analytics.md.
          trackEvent("transaction_added", {
            mode: prev.addMode,
            first: String(wasFirst),
          });
          return transaction;
        } catch {
          // Keep the form open with the captured values, so a transient failure
          // is visible and retryable instead of silently discarding the entry.
          set({ addSubmitting: false, addSaveError: "Couldn't save. Try again." });
          return false;
        }
      },

      toggleRecurring: async (id) => {
        const item = get().recurring.find((r) => r.id === id);
        if (!item) return;
        await updateRecurringApi(id, toRecurringInput({ ...item, paused: !item.paused }));
        await load();
      },

      markRecurringPaid: async (id, dueDate) => {
        await markRecurringPaidApi(id, dueDate);
        await load();
      },

      saveRecurring: async (input, id) => {
        if (id) await updateRecurringApi(id, input);
        else await apiCreateRecurring(input);
        await load();
      },

      removeRecurring: async (id) => {
        await deleteRecurringApi(id);
        await load();
      },

      saveCategory: async (input, id) => {
        if (id) await updateCategoryApi(id, input);
        const saved = id ?? (await createCategoryApi(input));
        await load();
        return saved;
      },

      removeCategory: async (id) => {
        await deleteCategoryApi(id);
        await load();
      },

      saveBusiness: async (input, id) => {
        if (id) await updateBusinessApi(id, input);
        else await createBusinessApi(input);
        await load();
      },

      removeBusiness: async (id) => {
        await deleteBusinessApi(id);
        await load();
      },

      categorizeBacklog: async () => {
        const result = await categorizeBacklogApi();
        await load();
        return result;
      },

      updateTransaction: async (id, input) => {
        const updated = await patchTransaction(id, input);
        set((prev) => ({
          transactions: reconcileTransactionPatch(
            prev.transactions,
            updated,
            input,
            prev.categories,
          ),
        }));
        // Summary and the full transaction list still reconcile from the
        // server, but the edit form no longer waits on the streamed payload.
        void load();
      },

      // Quick inline re-category (Transactions table): patch just the category,
      // carrying the row's other fields through unchanged. `applyToMerchant`
      // optionally propagates to every transaction from the same merchant.
      setTransactionCategory: async (id, categoryId, applyToMerchant = false) => {
        const txn = get().transactions.find((t) => t.id === id);
        if (!txn) return;
        const input = {
          merchant: txn.merchant,
          amountCents: txn.amountCents,
          categoryId,
          incomeSourceId: txn.incomeSourceId ?? null,
          kind: txn.kind ?? (txn.isIncome ? "income" : "expense"),
          note: txn.note ?? null,
          excludeFromBudget: Boolean(txn.excludeFromBudget),
          applyToMerchant,
        };
        const updated = await patchTransaction(id, input);
        set((prev) => ({
          transactions: reconcileTransactionPatch(
            prev.transactions,
            updated,
            input,
            prev.categories,
          ),
        }));
        void load();
      },

      // Bulk categorize (Transactions multi-select): assign one category to many
      // rows in a single request, then refresh.
      bulkCategorize: async (ids, categoryId) => {
        const count = await bulkCategorizeApi(ids, categoryId);
        await load();
        return count;
      },

      bulkSetIncomeSource: async (ids, incomeSourceId) => {
        const count = await bulkSetIncomeSourceApi(ids, incomeSourceId);
        await load();
        return count;
      },

      bulkExclude: async (ids) => {
        const count = await bulkExcludeApi(ids);
        await load();
        return count;
      },

      bulkInclude: async (ids) => {
        const count = await bulkIncludeApi(ids);
        await load();
        return count;
      },

      bulkDelete: (ids) => removeTransactions(ids, () => bulkDeleteApi(ids)),

      deleteTransaction: async (id) => {
        await removeTransactions([id], () => apiDeleteTransaction(id));
      },

      // The server swaps the purchase for the group expense in one save, so the row
      // leaves like a deletion and comes back if that save fails.
      moveToGroup: async (id, operation, group) => {
        const result = await removeTransactions([id], () => get().saveGroup(operation, group));
        // Opening the group next shows the month the purchase was in.
        if (operation.type === "entry")
          set((prev) => ({
            groupMonths: {
              ...prev.groupMonths,
              [group.id]: operation.entry.occurredOn.slice(0, 7),
            },
          }));
        return result;
      },

      acknowledgeRelease: async (version) => {
        const accountId = get().user.id;
        const user = await acknowledgeReleaseApi(version);
        // A response belonging to a signed-out account cannot replace the next user's state.
        if (get().flowStep === "done" && get().user.id === accountId) set({ user });
      },

      updateProfile: async (input) => {
        const user = await apiUpdateProfile(input);
        set({ user });
      },

      saveGoal: async (input, id) => {
        if (id) await updateGoalApi(id, input);
        else await apiCreateGoal(input);
        await load();
      },

      removeGoal: async (id) => {
        await deleteGoalApi(id);
        await load();
      },

      sweepRoundups: async () => {
        const result = await sweepRoundupsApi();
        await load();
        return result;
      },

      saveBudgetPlan: async (plan) => {
        const { id: userId, budgetPoolCents } = get().user;
        await saveBudgetPlanApi(plan);
        if (get().user.id !== userId) return;
        // Funnel step: fire once when the budget goes from unset (0) to a real
        // value. No amount is sent — just that a budget now exists.
        if (budgetPoolCents === 0 && (plan.budgetPoolCents ?? 0) > 0) trackEvent("budget_set");
        // The committed amounts show at once, even if the refresh below fails.
        set((prev) => ({
          user: {
            ...prev.user,
            budgetPoolCents: plan.budgetPoolCents ?? prev.user.budgetPoolCents,
          },
          webBudgets: { ...prev.webBudgets, ...plan.allocations },
        }));
        await load();
      },

      login: async (email, password) => {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) throw await passwordRequestError(res, "Login failed.");
        const result = await load();
        if (result === "cancelled" || result === "signed-out") return;
        identifyUser(get().user.id);
        set({ flowStep: "done" });
      },

      signup: async (email, password) => {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok)
          throw new Error((await res.json().catch(() => ({}))).error ?? "Sign up failed.");
        const result = await load();
        if (result === "cancelled" || result === "signed-out") return;
        // Top of the onboarding funnel — see docs/analytics.md.
        identifyUser(get().user.id);
        trackEvent("signup_completed");
        // Land the user straight in the app; post-signup setup (budget, goal)
        // now happens via Home activation, not a gated wizard — see plans/007.
        set({ flowStep: "done" });
      },

      clearSessionState: () => {
        personal.cancel();
        get().clearGroup();
        get().clearBusinessLedger();
        const {
          visualTheme,
          themePref,
          theme,
          editedHighlight,
          homeNotes,
          balancesHidden,
          localePref,
          locale,
        } = get();
        resetAnalytics();
        set({
          ...initialState(),
          visualTheme,
          themePref,
          theme,
          editedHighlight,
          homeNotes,
          balancesHidden,
          localePref,
          locale,
          flowStep: "login",
        });
      },
      logout: async () => {
        get().clearSessionState();
        try {
          await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
        } catch {
          /* The local session remains locked when the network is unavailable. */
        }
      },

      refresh: async () => {
        await load();
      },

      bootstrap: async () => {
        void initAnalytics();
        try {
          // Time-boxed: a hanging /api/auth/me (or the summary load below) must
          // never trap the app on the boot splash. On timeout it rejects and we
          // fall through to the login gate, keeping public pages reachable.
          const res = await fetchWithTimeout("/api/auth/me");
          if (res.ok) {
            const result = await load();
            if (result === "cancelled" || result === "signed-out") return;
            identifyUser(get().user.id);
            set({ flowStep: "done" });
            return;
          }
        } catch {
          // not signed in / API unreachable / timed out — fall through
        }
        // Auth check resolved as "not signed in" — show the login gate.
        get().clearSessionState();
        // "Create account" links open the gate on sign-up.
        set({ flowStep: initialAuthStep(window.location.pathname, window.location.search) });
      },
    };
  });
}
