import { normalizeMerchant } from "./normalize";
import { parseDateStrict } from "./date";
import { transactionAmountRequired } from "../transactions/requirements";
import type { MerchantRuleInput } from "./merchant-rules";
import type { DerivedRow, TxnKind } from "./types";

/** Final `POST /api/import` is a new trust boundary: the rows no longer come
 *  from a server-parsed CSV but from the client, after the user has edited them
 *  in the review step. So every field is validated hard before it is persisted.
 *  Pure — the caller supplies the user's owned category/income-source ids. */

const ALLOWED_KINDS = new Set<TxnKind>([
  "expense",
  "income",
  "reimbursement",
  "transfer",
  "payment",
]);

// Caps: a confirmed import can be large, but not unbounded. These bound the
// request so a single call can't exhaust memory or write absurd data.
const MAX_ROWS = 50_000;
const MAX_MERCHANT = 120;
const MAX_NOTE = 280;
const MAX_ACCOUNT = 256;
const MAX_SOURCE_CATEGORY = 256;
// Hard magnitude bound (~$10B) on top of the safe-integer / non-zero check.
const MAX_ABS_CENTS = 1_000_000_000_00;
// Keep the error payload bounded even when many rows are bad.
const MAX_ERRORS = 50;

/** The per-row shape the client sends to the final import. A superset of the
 *  persist-relevant fields of a `ReviewRow`, with `categoryId` being the user's
 *  **confirmed** category (accepted suggestion or override). */
export interface EditedImportRow {
  merchant: string;
  amountCents: number;
  occurredAt: string;
  kind: TxnKind;
  excludeFromBudget: boolean;
  categoryId: string | null;
  incomeSourceId: string | null;
  sourceCategory: string | null;
  sourceAccount: string | null;
  note: string | null;
}

export type EditedRowsResult =
  | { ok: true; rows: DerivedRow[]; merchantRules: MerchantRuleInput[] }
  | { ok: false; errors: string[] };

const str = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
};

/** Validate the client's edited rows and turn them into `DerivedRow`s ready for
 *  `persistResolvedRows`, plus the merchant rules to cache from the confirmed
 *  categories (so a user's review edits teach future imports). */
export function validateEditedRows(
  body: unknown,
  ownedCategoryIds: ReadonlySet<string>,
  ownedIncomeSourceIds: ReadonlySet<string>,
): EditedRowsResult {
  const rawRows = (body as { rows?: unknown })?.rows;
  if (!Array.isArray(rawRows)) return { ok: false, errors: ["rows must be an array"] };
  if (rawRows.length === 0) return { ok: false, errors: ["rows must not be empty"] };
  if (rawRows.length > MAX_ROWS) return { ok: false, errors: [`too many rows (max ${MAX_ROWS})`] };

  const errors: string[] = [];
  const addError = (i: number, message: string) => {
    if (errors.length < MAX_ERRORS) errors.push(`row ${i + 1}: ${message}`);
  };

  const rows: DerivedRow[] = [];
  // Confirmed category per merchant pattern (last row wins), to teach imports.
  const ruleByPattern = new Map<string, MerchantRuleInput>();

  rawRows.forEach((raw, i) => {
    const input = (raw ?? {}) as Record<string, unknown>;

    const merchant = typeof input.merchant === "string" ? input.merchant.trim() : "";
    if (!merchant) addError(i, "merchant is required");
    else if (merchant.length > MAX_MERCHANT)
      addError(i, `merchant must be ${MAX_MERCHANT} characters or fewer`);

    const amountCents = input.amountCents;
    if (transactionAmountRequired(amountCents))
      addError(i, "amountCents must be a non-zero integer number of cents");
    else if (Math.abs(amountCents as number) > MAX_ABS_CENTS)
      addError(i, "amountCents is out of range");

    const dateResult = parseDateStrict(
      typeof input.occurredAt === "string" ? input.occurredAt : "",
    );
    if (!dateResult.ok) addError(i, "occurredAt must be a valid ISO date");

    let kind: TxnKind = "expense";
    if (!ALLOWED_KINDS.has(input.kind as TxnKind))
      addError(i, `kind must be one of ${[...ALLOWED_KINDS].join(", ")}`);
    else kind = input.kind as TxnKind;

    const categoryId = str(input.categoryId);
    if (categoryId && !ownedCategoryIds.has(categoryId))
      addError(i, "categoryId does not belong to you");

    // Income source only rides income rows; a mismatch is silently dropped
    // rather than failing the whole import.
    let incomeSourceId = str(input.incomeSourceId);
    if (incomeSourceId && !ownedIncomeSourceIds.has(incomeSourceId))
      addError(i, "incomeSourceId does not belong to you");
    if (incomeSourceId && kind !== "income") incomeSourceId = null;

    const note = str(input.note);
    if (note && note.length > MAX_NOTE) addError(i, `note must be ${MAX_NOTE} characters or fewer`);
    const sourceAccount = str(input.sourceAccount);
    if (sourceAccount && sourceAccount.length > MAX_ACCOUNT)
      addError(i, `sourceAccount must be ${MAX_ACCOUNT} characters or fewer`);
    const sourceCategory = str(input.sourceCategory);
    if (sourceCategory && sourceCategory.length > MAX_SOURCE_CATEGORY)
      addError(i, `sourceCategory must be ${MAX_SOURCE_CATEGORY} characters or fewer`);

    const excludeFromBudget = input.excludeFromBudget === true;

    if (errors.length >= MAX_ERRORS || !dateResult.ok) return;

    rows.push({
      row: {
        occurredAt: dateResult.iso,
        merchant,
        amountCents: amountCents as number,
        sourceCategory,
        sourceTransactionType: null,
        sourceIncome: null,
        sourceAccount,
        note,
        kind,
        excludeFromBudget,
      },
      categoryId,
      categorySource: null,
      incomeSourceId,
    });

    // Teach future imports from the confirmed category (skip excluded/internal
    // moves — they're intentionally uncategorized).
    if (categoryId && !excludeFromBudget) {
      const pattern = normalizeMerchant(merchant);
      if (pattern)
        ruleByPattern.set(pattern, { pattern, categoryId, source: "ai", label: merchant });
    }
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, rows, merchantRules: [...ruleByPattern.values()] };
}
