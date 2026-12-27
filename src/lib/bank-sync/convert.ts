import { classify } from "@/lib/import/classify";
import { displayMerchant } from "@/lib/import/display";
import type { TxnKind } from "@/lib/import/types";
import type { PlaidTransaction, TransactionsPage } from "./plaid-api";

/** Plaid's report turned into Sprout's terms. Pure; no database or network. */

/** Same limit as typed entries. */
const MAX_MERCHANT = 120;
/** What an integer column holds. */
export const MAX_CENTS = 2_147_483_647;

export interface BankEntry {
  plaidTransactionId: string;
  merchant: string;
  /** Signed cents in Sprout's convention: negative = money out. */
  amountCents: number;
  /** The day of the purchase, YYYY-MM-DD. */
  occurredOn: string;
  kind: TxnKind;
  excludeFromBudget: boolean;
}

/** The only place Plaid's decimals and opposite sign are dealt with. */
export function toCents(plaidAmount: number): number {
  const cents = Math.round(plaidAmount * 100);
  return cents === 0 ? 0 : -cents;
}

/**
 * Money moved between someone's own accounts, or borrowed. Deliberately not every
 * TRANSFER_ category: cash withdrawals, deposits, wires and payments to people
 * through apps are usually real spending or income, and hiding those would be
 * harder to notice than one the person has to exclude.
 */
const OWN_MONEY = new Set([
  "TRANSFER_IN_ACCOUNT_TRANSFER",
  "TRANSFER_IN_CASH_ADVANCES_AND_LOANS",
  "TRANSFER_IN_INVESTMENT_AND_RETIREMENT_FUNDS",
  "TRANSFER_IN_SAVINGS",
  "TRANSFER_OUT_ACCOUNT_TRANSFER",
  "TRANSFER_OUT_CRYPTO",
  "TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS",
  "TRANSFER_OUT_SAVINGS",
]);

/** Plaid's category in the words `classify()` already understands from CSV files. */
function sourceCategory(detailed: string): string | null {
  if (OWN_MONEY.has(detailed) || detailed.startsWith("LOAN_DISBURSEMENTS")) return "transfer";
  // Card, loan and mortgage payments, which imports keep out of the budget too.
  if (detailed.startsWith("LOAN_PAYMENTS")) return "loan payment";
  return null;
}

/** The type of an amount nothing special is known about. Nobody earns income on a
 *  credit card: money in that is not a payment is a refund, and counting it as
 *  income would inflate both sides of the budget. */
export function everydayType(
  amountCents: number,
  isCreditCard: boolean,
): Pick<BankEntry, "kind" | "excludeFromBudget"> {
  const kind = amountCents < 0 ? "expense" : isCreditCard ? "reimbursement" : "income";
  return { kind, excludeFromBudget: false };
}

/** For the ledger, so null while still pending. */
export function toEntry(plaid: PlaidTransaction, isCreditCard: boolean): BankEntry | null {
  return plaid.pending ? null : convert(plaid, isCreditCard);
}

/** For Upcoming, so null once posted. */
export function toPending(plaid: PlaidTransaction, isCreditCard: boolean): BankEntry | null {
  return plaid.pending ? convert(plaid, isCreditCard) : null;
}

/** Null for anything Sprout cannot show: not CAD, or an amount it cannot record. */
function convert(plaid: PlaidTransaction, isCreditCard: boolean): BankEntry | null {
  const amountCents = toCents(plaid.amount);
  if (plaid.iso_currency_code !== "CAD") return null;
  if (amountCents === 0 || !(Math.abs(amountCents) <= MAX_CENTS)) return null;

  const merchant =
    // Only the bank's own wording SHOUTS; Plaid's tidy names (KFC) are right as they are.
    (plaid.merchant_name?.trim() || displayMerchant(plaid.name || ""))
      .slice(0, MAX_MERCHANT)
      .trim() || "Bank transaction";
  const category = sourceCategory(plaid.personal_finance_category?.detailed ?? "");
  let type = classify(category, amountCents, merchant);
  // The bank's own wording can say "payment" where Plaid's tidy name does not.
  if (!type.excludeFromBudget) type = classify(category, amountCents, plaid.name || "");
  if (!type.excludeFromBudget) type = everydayType(amountCents, isCreditCard);

  return {
    plaidTransactionId: plaid.transaction_id,
    merchant,
    amountCents,
    occurredOn: plaid.authorized_date ?? plaid.date,
    ...type,
  };
}

export interface BankChanges {
  /** Latest version of everything added or changed, by Plaid id. */
  current: Map<string, PlaidTransaction>;
  removed: Set<string>;
}

/** Reduce the pages of one sync to a final answer for each transaction. */
export function collapsePages(pages: TransactionsPage[]): BankChanges {
  const current = new Map<string, PlaidTransaction>();
  const removed = new Set<string>();
  for (const page of pages) {
    for (const plaid of [...page.added, ...page.modified]) {
      // Corrected to nothing: the same as never having happened.
      if (toCents(plaid.amount) === 0) {
        current.delete(plaid.transaction_id);
        removed.add(plaid.transaction_id);
      } else {
        current.set(plaid.transaction_id, plaid);
        removed.delete(plaid.transaction_id);
      }
    }
    for (const { transaction_id } of page.removed) {
      current.delete(transaction_id);
      removed.add(transaction_id);
    }
  }
  return { current, removed };
}
