/** Types for the format-agnostic CSV import pipeline (plan 002, plan 014). */

import type { DecimalNotation } from "./amount";

export type TxnKind = "expense" | "income" | "reimbursement" | "transfer" | "payment";

/** How a source CSV's amount column(s) map to a signed cents value.
 *  `signedByType` covers sources (e.g. legacy Mint) that store a positive
 *  magnitude plus a separate debit/credit type column. */
export type AmountMapping =
  | { mode: "signed"; column: string; expensesArePositive?: boolean }
  | { mode: "debitCredit"; debitColumn: string; creditColumn: string }
  | { mode: "inflowOutflow"; inflowColumn: string; outflowColumn: string }
  | {
      mode: "signedByType";
      column: string;
      typeColumn: string;
      debitValues: readonly string[];
      creditValues: readonly string[];
    };

/** Declares how a CSV's columns become Sprout transaction fields. A preset
 *  (e.g. Monarch) is just a saved ImportMapping. `decimal` declares the money
 *  notation so a decimal comma can't be misread; omit for period (US). */
export interface ImportMapping {
  name: string;
  date: { column: string; format?: string };
  merchant: { column: string };
  amount: AmountMapping;
  category?: { column: string };
  /** Optional spreadsheet column that explicitly declares Expense, Income,
   * Reimbursement, Transfer, or Payment. It overrides inferred classification. */
  transactionType?: { column: string };
  /** Optional CSV column that names an existing income source. Applied only to
   * positive rows; unmatched names remain unassigned rather than creating data. */
  incomeSource?: { column: string };
  account?: { column: string } | { fixedName: string };
  notes?: { column: string };
  decimal?: DecimalNotation;
  /** Negate every resolved amount. A preview-level correction for a file whose
   *  sign convention is inverted (e.g. a credit-card export read as a bank one);
   *  applied after the amount mode, so it works for all modes. */
  flipSigns?: boolean;
}

/** A row after column-mapping, before classify/dedupe. */
export interface MappedRow {
  occurredAt: string; // ISO date (YYYY-MM-DD)
  merchant: string;
  amountCents: number; // signed
  sourceCategory: string | null;
  sourceTransactionType: string | null;
  sourceIncome: string | null;
  sourceAccount: string | null;
  note: string | null;
}

/** A fully-processed row ready to persist. */
export interface ImportRow extends MappedRow {
  kind: TxnKind;
  excludeFromBudget: boolean;
  externalId: string;
}

/** Where a resolved category came from, for the review UI's provenance badge.
 *  `explicit` = the file's own category matched a user category; `preset` = a
 *  preset's category map; `rule` = a rule someone made; `history` = what this
 *  ledger usually chooses for the merchant; `ai` = the Claude fallback; `null` =
 *  left uncategorized, or picked by hand in review. */
export type CategorySource = "explicit" | "preset" | "rule" | "history" | "ai" | null;

/** A row after column-mapping, classification, and category/income resolution,
 *  before persistence. Produced by `deriveResolvedRows` with no writes, and the
 *  shape the review step edits. `externalId` is recomputed at persist time from
 *  the (possibly edited) final values, so it is intentionally absent here. */
export interface DerivedRow {
  row: Omit<ImportRow, "externalId">;
  categoryId: string | null;
  categorySource: CategorySource;
  incomeSourceId: string | null;
}

/** A single reviewable row sent to the client by `POST /api/import/preview`.
 *  Flat and serializable — no DB ids beyond the suggested category. The client
 *  edits `merchant`/`amountCents`/`occurredAt`/`suggestedCategoryId` and sends
 *  the confirmed rows back to `POST /api/import`. */
export interface ReviewRow {
  /** Stable per-preview id so client edits survive re-renders without keys
   *  derived from mutable fields. */
  clientId: string;
  merchant: string;
  amountCents: number; // signed
  occurredAt: string; // ISO date (YYYY-MM-DD)
  kind: TxnKind;
  excludeFromBudget: boolean;
  sourceCategory: string | null;
  suggestedCategoryId: string | null;
  categorySource: CategorySource;
  incomeSourceId: string | null;
  sourceAccount: string | null;
  note: string | null;
  /** True when this row matches a prior channel capture (WhatsApp/Siri) and
   *  would be reconciled away rather than written (plans/008). */
  duplicate: boolean;
}

/** Result of `POST /api/import/preview`: the review rows plus a count of how
 *  many distinct merchants the AI fallback resolved this run. */
export interface ImportPreview {
  rows: ReviewRow[];
  aiCategorized: number;
  /** Group imports only: file rows a group cannot store, left out of `rows`. */
  skipped?: number;
}

/** Outcome of an import run — returned to the client and logged by the CLI.
 *  One definition, shared by the server pipeline and the client hook. */
export interface ImportSummary {
  imported: number;
  excluded: number;
  uncategorized: number;
  /** CSV rows skipped because they duplicate a prior channel capture (plans/008). */
  reconciled: number;
  accounts: number;
  /** Merchants categorized by the AI fallback this run (each cached as a rule). */
  aiCategorized: number;
}
