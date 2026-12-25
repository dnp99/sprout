import { ledgerDay } from "@/lib/calendar";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import type { BankEntry } from "./convert";

/**
 * What to do with a ledger row when the bank changes its mind. Pure rules; the
 * writes are in save.ts.
 *
 * "Edited" is read from timestamps. When sync writes a ledger row it gives the row
 * and its bank record the same `updatedAt`, and everything else that changes a row
 * moves only the row's. So the two differ exactly when someone has edited it.
 */

export interface LedgerState {
  amountCents: number;
  occurredAt: Date;
  updatedAt: Date;
}

/** What the bank said last time. */
export interface BankState {
  amountCents: number;
  occurredOn: string;
  createdLedgerRow: boolean;
  updatedAt: Date;
}

export function isEdited(bank: BankState, ledger: LedgerState): boolean {
  return bank.updatedAt.getTime() !== ledger.updatedAt.getTime();
}

type Revision = Partial<
  Pick<BankEntry, "amountCents" | "kind" | "excludeFromBudget"> & {
    occurredAt: Date;
    categoryId: null;
  }
>;

/** The fields to update, or null when there is nothing to do. A field the person
 *  changed no longer matches what the bank said before, and is left alone. */
export function reviseLedger(
  bank: BankState,
  ledger: LedgerState,
  next: BankEntry,
): Revision | null {
  // Something the person entered themselves keeps their amount and date.
  if (!bank.createdLedgerRow) return null;
  const revision: Revision = {};
  if (next.amountCents !== bank.amountCents && ledger.amountCents === bank.amountCents) {
    revision.amountCents = next.amountCents;
    // Money out became money in, or the reverse: the old type no longer fits.
    if (next.amountCents > 0 !== bank.amountCents > 0) {
      revision.kind = next.kind;
      revision.excludeFromBudget = next.excludeFromBudget;
      if (next.kind === "income" || next.excludeFromBudget) revision.categoryId = null;
    }
  }
  if (
    next.occurredOn !== bank.occurredOn &&
    occurredAtInputValue(ledger.occurredAt) === bank.occurredOn
  )
    revision.occurredAt = ledgerDay(next.occurredOn);
  return Object.keys(revision).length ? revision : null;
}

/**
 * The bank says a transaction never happened.
 * - "delete": sync added it and nobody touched it, so it goes.
 * - "review": sync added it but the person edited it. They decide.
 * - "forget": nothing of ours is in the ledger; drop only the bank record.
 */
export function onRemoved(
  bank: BankState,
  ledger: LedgerState | null,
): "delete" | "review" | "forget" {
  if (!ledger || !bank.createdLedgerRow) return "forget";
  return isEdited(bank, ledger) ? "review" : "delete";
}
