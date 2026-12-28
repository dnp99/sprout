import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Activity } from "./Activity";

const state = vi.hoisted(() => ({ transactionsLoading: true }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (value: unknown) => unknown) =>
    select({
      transactions: [],
      groupList: [],
      transactionsLoading: state.transactionsLoading,
      categories: [],
      incomeSources: [],
      businesses: [],
      txnCategoryIds: [],
      txnQuickType: "all",
      mobileTxnScope: "all",
      txnCategory: "all",
      txnBusinessId: "all",
      txnOrigin: "all",
      txnBusinessPeriod: "month",
      txnQuery: "",
      viewMonthKey: "2026-11",
      mobileTxnAllDates: false,
      webDateFrom: "",
      webDateTo: "",
      txnAmountMin: "",
      txnAmountMax: "",
      set: vi.fn(),
    }),
}));
vi.mock("@/hooks/useBusinessLedger", () => ({ useBusinessLedger: () => [] }));
vi.mock("@/lib/pwa/ledger-view", () => ({ personalLedgerViewIdentity: () => "maple" }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("@/components/shared/GroupShareNotices", () => ({ GroupShareNotices: () => null }));
vi.mock("@/components/shared/BankSignInAlert", () => ({ BankSignInAlert: () => null }));
vi.mock("@/components/shared/bank-review/BankReview", () => ({ BankReview: () => null }));
vi.mock("@/components/shared/BusinessActivity", () => ({ BusinessActivitySummary: () => null }));
vi.mock("@/components/shared/MobileTransactionSummary", () => ({
  MobileTransactionTotals: () => null,
  MobileTransactionCount: () => <span>count</span>,
}));
vi.mock("@/components/web/TransactionFilters", () => ({
  TransactionFilters: () => null,
  amountBoundToCents: () => null,
}));

let root: ReturnType<typeof createRoot>;
let host: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("doesn't claim there are no matches, or zero totals, before the rows arrive", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  state.transactionsLoading = true;
  act(() => root.render(<Activity />));
  expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
  expect(host.textContent).not.toContain("noMatchTitle");
  expect(host.textContent).not.toContain("count");
  expect(host.querySelector<HTMLElement>(".mobile-transaction-summary")!.hidden).toBe(true);
  state.transactionsLoading = false;
  act(() => root.render(<Activity key="loaded" />));
  expect(host.querySelector('[aria-busy="true"]')).toBeNull();
  expect(host.textContent).toContain("noMatchTitle");
});
