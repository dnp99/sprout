import { describe, expect, it } from "vitest";
import { ledgerDay } from "@/lib/calendar";
import { onRemoved, reviseLedger, type BankState, type LedgerState } from "./changes";
import type { BankEntry } from "./convert";

const synced = new Date("2026-12-05T08:00:00.123Z");
const bank = (over: Partial<BankState> = {}): BankState => ({
  amountCents: -1000,
  occurredOn: "2026-12-03",
  createdLedgerRow: true,
  updatedAt: synced,
  ...over,
});
const ledger = (over: Partial<LedgerState> = {}): LedgerState => ({
  amountCents: -1000,
  occurredAt: ledgerDay("2026-12-03"),
  updatedAt: synced,
  ...over,
});
const next = (over: Partial<BankEntry> = {}): BankEntry => ({
  plaidTransactionId: "t1",
  merchant: "Corner Cafe",
  amountCents: -1000,
  occurredOn: "2026-12-03",
  kind: "expense",
  excludeFromBudget: false,
  ...over,
});

describe("reviseLedger", () => {
  it("follows the bank's amount and date", () => {
    expect(
      reviseLedger(bank(), ledger(), next({ amountCents: -1200, occurredOn: "2026-12-04" })),
    ).toEqual({ amountCents: -1200, occurredAt: ledgerDay("2026-12-04") });
  });

  it("does nothing when only the name changed", () => {
    expect(reviseLedger(bank(), ledger(), next({ merchant: "Other" }))).toBeNull();
  });

  it("leaves the field the person changed and updates the other", () => {
    const change = next({ amountCents: -1200, occurredOn: "2026-12-04" });
    expect(reviseLedger(bank(), ledger({ amountCents: -500 }), change)).toEqual({
      occurredAt: ledgerDay("2026-12-04"),
    });
    expect(reviseLedger(bank(), ledger({ occurredAt: ledgerDay("2026-11-30") }), change)).toEqual({
      amountCents: -1200,
    });
  });

  it("never changes something the person entered", () => {
    const matched = bank({ createdLedgerRow: false });
    expect(reviseLedger(matched, ledger(), next({ amountCents: -1200 }))).toBeNull();
  });

  it("changes the type when money out becomes money in", () => {
    const refund = next({ amountCents: 1000, kind: "reimbursement" });
    expect(reviseLedger(bank(), ledger(), refund)).toEqual({
      amountCents: 1000,
      kind: "reimbursement",
      excludeFromBudget: false,
    });
    expect(
      reviseLedger(bank(), ledger(), next({ amountCents: 1000, kind: "income" })),
    ).toMatchObject({ kind: "income", categoryId: null });
  });
});

describe("onRemoved", () => {
  const edited = ledger({ updatedAt: new Date(synced.getTime() + 1) });
  it.each([
    ["delete", bank(), ledger()],
    ["review", bank(), edited],
    ["forget", bank({ createdLedgerRow: false }), edited],
    ["forget", bank(), null],
  ] as const)("answers %s", (action, record, row) => expect(onRemoved(record, row)).toBe(action));
});
