import { expect, it } from "vitest";
import { personalLedgerViewIdentity } from "./ledger-view";

type View = Parameters<typeof personalLedgerViewIdentity>[0];
const view: View = {
  user: { id: "sample" } as View["user"],
  viewMonthKey: "2026-11",
  txnBusinessId: "all",
  txnOrigin: "all",
  txnBusinessPeriod: "month",
  mobileTxnScope: "all",
  mobileTxnAllDates: false,
  txnQuickType: "all",
  txnCategory: "all",
  txnQuery: "",
  txnCategoryIds: [],
  webDateFrom: "",
  webDateTo: "",
  txnAmountMin: "",
  txnAmountMax: "",
};
it("separates every requested filter without depending on record data", () => {
  const base = personalLedgerViewIdentity(view);
  for (const patch of [
    { txnQuery: "market" },
    { viewMonthKey: "2026-10" },
    { txnBusinessId: "studio" },
    { txnOrigin: "manual" },
    { txnBusinessPeriod: "all" },
    { mobileTxnScope: "income" },
    { mobileTxnAllDates: true },
    { txnQuickType: "excluded" },
    { txnCategory: "food" },
    { txnCategoryIds: ["food"] },
    { webDateFrom: "2026-11-01" },
    { webDateTo: "2026-11-02" },
    { txnAmountMin: "10" },
    { txnAmountMax: "20" },
  ] as Partial<View>[])
    expect(personalLedgerViewIdentity({ ...view, ...patch })).not.toBe(base);
  expect(personalLedgerViewIdentity({ ...view })).toBe(base);
});
it("treats category membership order as the same view", () => {
  expect(personalLedgerViewIdentity({ ...view, txnCategoryIds: ["a", "b"] })).toBe(
    personalLedgerViewIdentity({ ...view, txnCategoryIds: ["b", "a"] }),
  );
});
