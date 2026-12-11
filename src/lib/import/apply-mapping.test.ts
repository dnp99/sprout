import { describe, expect, it } from "vitest";
import { amountToCents, applyMapping } from "./apply-mapping";
import type { AmountMapping, ImportMapping } from "./types";

describe("amountToCents signedByType", () => {
  const mapping: AmountMapping = {
    mode: "signedByType",
    column: "Amount",
    typeColumn: "Transaction Type",
    debitValues: ["debit"],
    creditValues: ["credit"],
  };

  it("makes debits negative and credits positive from a positive magnitude", () => {
    expect(amountToCents({ Amount: "64.20", "Transaction Type": "debit" }, mapping)).toBe(-6420);
    expect(amountToCents({ Amount: "3200.00", "Transaction Type": "credit" }, mapping)).toBe(
      320000,
    );
  });

  it("matches the type case-insensitively", () => {
    expect(amountToCents({ Amount: "5.00", "Transaction Type": "DEBIT" }, mapping)).toBe(-500);
  });

  it("treats an unknown type as an outflow (the preflight rejects it separately)", () => {
    expect(amountToCents({ Amount: "5.00", "Transaction Type": "???" }, mapping)).toBe(-500);
  });
});

describe("applyMapping income source", () => {
  it("maps an optional income-source column without changing the amount", () => {
    const mapping: ImportMapping = {
      name: "test",
      date: { column: "Date" },
      merchant: { column: "Merchant" },
      amount: { mode: "signed", column: "Amount" },
      incomeSource: { column: "Income type" },
    };
    expect(
      applyMapping(
        { Date: "2026-01-02", Merchant: "Acme", Amount: "2500.00", "Income type": "Main job" },
        mapping,
      ).sourceIncome,
    ).toBe("Main job");
  });

  it("maps an explicit transaction-type column independently of amount type", () => {
    const mapping: ImportMapping = {
      name: "test",
      date: { column: "Date" },
      merchant: { column: "Merchant" },
      amount: { mode: "signed", column: "Amount" },
      transactionType: { column: "Transaction Type" },
    };
    expect(
      applyMapping(
        {
          Date: "2026-01-02",
          Merchant: "Employer",
          Amount: "100.00",
          "Transaction Type": "Income",
        },
        mapping,
      ).sourceTransactionType,
    ).toBe("Income");
  });
});

describe("amountToCents existing modes still work", () => {
  it("signed / debitCredit / inflowOutflow", () => {
    expect(amountToCents({ A: "-5.00" }, { mode: "signed", column: "A" })).toBe(-500);
    expect(
      amountToCents(
        { D: "5.00", C: "" },
        { mode: "debitCredit", debitColumn: "D", creditColumn: "C" },
      ),
    ).toBe(-500);
    expect(
      amountToCents(
        { In: "", Out: "5.00" },
        { mode: "inflowOutflow", inflowColumn: "In", outflowColumn: "Out" },
      ),
    ).toBe(-500);
  });

  it("expensesArePositive negates a signed column (credit-card convention)", () => {
    const amount: AmountMapping = { mode: "signed", column: "A", expensesArePositive: true };
    expect(amountToCents({ A: "26.95" }, amount)).toBe(-2695); // a purchase → expense
    expect(amountToCents({ A: "-1600.00" }, amount)).toBe(160000); // a payment → money in
  });
});

describe("applyMapping flipSigns", () => {
  const base: ImportMapping = {
    name: "test",
    date: { column: "Date" },
    merchant: { column: "Merchant" },
    amount: { mode: "signed", column: "Amount" },
  };
  const row = { Date: "2026-01-02", Merchant: "Acme", Amount: "26.95" };

  it("negates the resolved amount when set, and leaves it untouched otherwise", () => {
    expect(applyMapping(row, base).amountCents).toBe(2695);
    expect(applyMapping(row, { ...base, flipSigns: true }).amountCents).toBe(-2695);
  });

  it("composes with the amount mode rather than replacing it", () => {
    // debitCredit resolves −500; flipping yields +500.
    const mapping: ImportMapping = {
      ...base,
      amount: { mode: "debitCredit", debitColumn: "D", creditColumn: "C" },
      flipSigns: true,
    };
    expect(
      applyMapping({ Date: "2026-01-02", Merchant: "Acme", D: "5.00", C: "" }, mapping).amountCents,
    ).toBe(500);
  });
});
