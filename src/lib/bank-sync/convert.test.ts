import { describe, expect, it } from "vitest";
import { collapsePages, toCents, toEntry, toPending } from "./convert";
import type { PlaidTransaction, TransactionsPage } from "./plaid-api";

const plaid = (over: Partial<PlaidTransaction> = {}): PlaidTransaction => ({
  transaction_id: "t1",
  account_id: "a1",
  amount: 12.34,
  iso_currency_code: "CAD",
  date: "2026-12-05",
  authorized_date: "2026-12-03",
  name: "CORNER CAFE #12 TORONTO",
  merchant_name: "Corner Cafe",
  pending: false,
  personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_COFFEE" },
  ...over,
});
const category = (detailed: string) => ({
  personal_finance_category: { primary: "", detailed },
});
const page = (over: Partial<TransactionsPage>): TransactionsPage => ({
  added: [],
  modified: [],
  removed: [],
  has_more: false,
  next_cursor: "c",
  ...over,
});

describe("toCents", () => {
  it.each([
    [12.34, -1234],
    [-12.34, 1234],
    // Decimals that floating point stores slightly low.
    [4.35, -435],
    [1.15, -115],
    [8.2, -820],
    [100000.01, -10000001],
  ])("turns %d into %d", (amount, cents) => expect(toCents(amount)).toBe(cents));

  it("never yields negative zero", () => expect(Object.is(toCents(0), 0)).toBe(true));
});

describe("toEntry", () => {
  it("uses the purchase day and tidy name", () => {
    expect(toEntry(plaid(), true)).toEqual({
      plaidTransactionId: "t1",
      merchant: "Corner Cafe",
      amountCents: -1234,
      occurredOn: "2026-12-03",
      kind: "expense",
      excludeFromBudget: false,
    });
  });

  it("falls back to the posting day and the bank's wording", () => {
    const entry = toEntry(plaid({ authorized_date: null, merchant_name: null }), false);
    expect(entry).toMatchObject({ occurredOn: "2026-12-05", merchant: "Corner Cafe #12 Toronto" });
    expect(toEntry(plaid({ merchant_name: "KFC" }), false)?.merchant).toBe("KFC");
    expect(toEntry(plaid({ merchant_name: "x".repeat(200) }), false)?.merchant).toHaveLength(120);
    expect(toEntry(plaid({ merchant_name: null, name: "" }), false)?.merchant).toBeTruthy();
  });

  it.each([
    ["pending", { pending: true }],
    ["another currency", { iso_currency_code: "USD" }],
    ["no stated currency", { iso_currency_code: null }],
    ["nothing", { amount: 0 }],
    ["an impossible amount", { amount: 1e12 }],
    ["a missing amount", { amount: Number.NaN }],
  ])("skips %s", (_name, over) => expect(toEntry(plaid(over), false)).toBeNull());

  it("keeps card payments out of the budget on both sides", () => {
    const payment = category("LOAN_PAYMENTS_CREDIT_CARD_PAYMENT");
    const excluded = { kind: "payment", excludeFromBudget: true };
    expect(toEntry(plaid({ ...payment, amount: 500 }), false)).toMatchObject(excluded);
    expect(toEntry(plaid({ ...payment, amount: -500 }), true)).toMatchObject(excluded);
  });

  it("recognizes a card payment from the bank's wording alone", () => {
    const entry = toEntry(
      plaid({
        amount: -500,
        merchant_name: "Example Bank",
        name: "PAYMENT RECEIVED - THANK YOU",
        personal_finance_category: null,
      }),
      true,
    );
    expect(entry).toMatchObject({ kind: "payment", excludeFromBudget: true });
  });

  it.each(["TRANSFER_OUT_ACCOUNT_TRANSFER", "TRANSFER_IN_SAVINGS", "LOAN_DISBURSEMENTS_PERSONAL"])(
    "treats %s as moving their own or borrowed money",
    (detailed) =>
      expect(toEntry(plaid(category(detailed)), false)).toMatchObject({
        kind: "transfer",
        excludeFromBudget: true,
      }),
  );

  it("counts cash and money sent to people as real", () => {
    for (const detailed of ["TRANSFER_OUT_WITHDRAWAL", "TRANSFER_OUT_TRANSFER_OUT_FROM_APPS"])
      expect(toEntry(plaid(category(detailed)), false)).toMatchObject({ kind: "expense" });
    expect(
      toEntry(plaid({ ...category("TRANSFER_IN_DEPOSIT"), amount: -80 }), false),
    ).toMatchObject({ kind: "income", excludeFromBudget: false });
  });

  it("records a refund on a card as a refund, and pay as income", () => {
    expect(toEntry(plaid({ amount: -20 }), true)).toMatchObject({
      kind: "reimbursement",
      amountCents: 2000,
      excludeFromBudget: false,
    });
    expect(toEntry(plaid({ ...category("INCOME_SALARY"), amount: -2000 }), false)?.kind).toBe(
      "income",
    );
  });
});

describe("collapsePages", () => {
  it("keeps the last word on each transaction", () => {
    const { current, removed } = collapsePages([
      page({ added: [plaid(), plaid({ transaction_id: "t2" }), plaid({ transaction_id: "t3" })] }),
      page({
        modified: [plaid({ amount: 20 }), plaid({ transaction_id: "t3", amount: 0 })],
        removed: [{ transaction_id: "t2" }],
      }),
    ]);
    expect([...current].map(([id, t]) => [id, t.amount])).toEqual([["t1", 20]]);
    expect([...removed].sort()).toEqual(["t2", "t3"]);
  });
});

describe("toPending", () => {
  it("takes only what has not posted, under the same limits", () => {
    expect(toPending(plaid(), false)).toBeNull();
    const pending = toPending(plaid({ pending: true }), false);
    expect(pending).toEqual(toEntry(plaid(), false));
    expect(toPending(plaid({ pending: true, iso_currency_code: "USD" }), false)).toBeNull();
  });
});
