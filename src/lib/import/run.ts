import { categoryIdsByLabel, categoryLabel } from "@/lib/categories/labels";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../db";
import { bankTransactions, categories, incomeSources, transactions } from "../../db/schema";
import { ledgerDay } from "@/lib/calendar";
import { aiMerchantCategories } from "./ai-merchants";
import {
  resolveCategoryKey,
  resolveUserCategoryId,
  resolvePresetCategoryId,
  type SproutCategoryKey,
} from "./category-map";
import { assignExternalIds } from "./dedupe";
import { merchantKey } from "./normalize";
import { persistTransactions, upsertAccount, type ResolvedRow } from "./persist";
import { partitionReconciled, type ReconcileCandidate } from "./reconcile";
import { buildImportRows } from "./pipeline";
import { getCachedPreview, previewSignature, setCachedPreview } from "./preview-cache";
import { readCsv } from "./read-csv";
import { buildReviewRows } from "./review";
import { merchantCategorizer, type MerchantCategorizer } from "../rules/history";
import { loadPersonalKnowledge } from "../rules/personal";
import type { DerivedRow, ImportMapping, ImportPreview, ImportSummary } from "./types";

export { KEY_TO_NAME } from "./category-map";

export interface ImportOptions {
  /** Run the Claude fallback for merchants left uncategorized after the static
   *  map, the person's rules and their history. Best-effort; never blocks the import. */
  aiCategorize?: boolean;
}

/** What `deriveResolvedRows` returns: the resolved (but unwritten) rows, plus
 *  the AI fallback's outcome so the caller can report it. */
export interface DeriveResult {
  rows: DerivedRow[];
  /** Distinct merchant patterns the AI fallback resolved this run. */
  aiCategorized: number;
}

/** Parse a CSV, map + classify + dedupe, and resolve each row's category
 *  (layers 1–3, plus the optional AI layer 4) and income source — **without any
 *  writes**. This is the read-only half of an import: it powers the review
 *  preview and the `db:import` script, and feeds `persistResolvedRows`. */
export async function deriveResolvedRows(
  userId: string,
  csvText: string,
  mapping: ImportMapping,
  categoryMap: Record<string, SproutCategoryKey>,
  options: ImportOptions = {},
  known?: MerchantCategorizer,
): Promise<DeriveResult> {
  const rows = buildImportRows(readCsv(csvText), mapping);
  const db = getDb();

  const userCategories = await db.select().from(categories).where(eq(categories.userId, userId));
  const idByName = new Map(userCategories.map((c) => [categoryLabel(userCategories, c), c.id]));
  const categoryIdByNormalizedName = categoryIdsByLabel(userCategories);
  const userIncomeSources = await db
    .select()
    .from(incomeSources)
    .where(eq(incomeSources.userId, userId));
  const incomeSourceIdByName = new Map(
    userIncomeSources.map((source) => [source.name.trim().toLocaleLowerCase(), source.id]),
  );

  // Layer 1 (the file and its static map), then what this ledger already knows
  // about the merchant: a rule the person made (2), else their usual choice (3).
  let lookup = known;
  if (!lookup) {
    const { rules, records, earlier } = await loadPersonalKnowledge(userId);
    lookup = merchantCategorizer(rules, records, earlier);
  }
  const resolved: DerivedRow[] = rows.map(({ externalId: _externalId, ...row }) => {
    // The file's explicit category is the most specific signal. It must win
    // over a broad preset mapping or "Uber → Transport" merchant rule, so a
    // user who has a Taxi category keeps their spreadsheet's Taxi rows there.
    const explicitCategoryId = resolveUserCategoryId(
      row.sourceCategory,
      categoryIdByNormalizedName,
    );
    const key = explicitCategoryId ? null : resolveCategoryKey(row.sourceCategory, categoryMap);
    const presetCategoryId = key ? resolvePresetCategoryId(key, categoryIdByNormalizedName) : null;
    let categoryId = explicitCategoryId ?? presetCategoryId;
    let categorySource: DerivedRow["categorySource"] = explicitCategoryId
      ? "explicit"
      : presetCategoryId
        ? "preset"
        : null;
    if (categoryId === null && needsSuggestion(row)) {
      const match = lookup(row.merchant);
      if (match) {
        categoryId = match.categoryId;
        categorySource = match.source;
      }
    }
    // Imported source labels resolve only to user-managed sources. An unknown
    // label stays unassigned, which avoids silently proliferating sources.
    const incomeSourceId =
      row.amountCents > 0 && row.sourceIncome
        ? (incomeSourceIdByName.get(row.sourceIncome.trim().toLocaleLowerCase()) ?? null)
        : null;
    return { row, categoryId, categorySource, incomeSourceId };
  });

  // Layer 4 (AI fallback). Its answers are saved on the transactions, which
  // makes them history for the next import, so no rule is created.
  const aiCategorized = options.aiCategorize ? await fillAiCategories(resolved, idByName) : 0;

  return { rows: resolved, aiCategorized };
}

/** Income is filed by source and internal moves stay out of the budget, so
 *  neither is ever given a category automatically. */
function needsSuggestion(row: DerivedRow["row"]): boolean {
  return !row.excludeFromBudget && row.kind !== "income";
}

/** Upsert accounts, recompute dedupe ids from final (possibly edited) values,
 *  reconcile against prior channel captures and persist.
 *  This is the write half of an import — shared by `runImport` and the final
 *  `POST /api/import` of the review stepper. */
export async function persistResolvedRows(
  userId: string,
  derived: DerivedRow[],
  aiCategorized = 0,
): Promise<ImportSummary> {
  // Accounts are the only find-or-create side effect; do it once per name.
  const accountIdByName = new Map<string, string>();
  for (const name of new Set(
    derived.map((d) => d.row.sourceAccount).filter((n): n is string => !!n),
  )) {
    accountIdByName.set(name, await upsertAccount(userId, name));
  }

  // Recompute external ids from the final rows so edits in the review step
  // produce correct dedupe keys; unedited rows recompute to identical ids.
  const withIds = assignExternalIds(derived.map((d) => d.row));
  const resolved: ResolvedRow[] = derived.map((d, i) => ({
    row: { ...d.row, externalId: withIds[i].externalId },
    categoryId: d.categoryId,
    incomeSourceId: d.incomeSourceId,
    accountId: d.row.sourceAccount ? (accountIdByName.get(d.row.sourceAccount) ?? null) : null,
  }));

  // Reconcile against channel captures (WhatsApp/Siri) and bank sync: a purchase
  // already recorded there and present in this CSV is skipped, so it isn't
  // double-counted (plans/008, plans/040). Manual/imported rows aren't candidates.
  const existing = await loadExisting(userId);
  const { toWrite, reconciled } = partitionReconciled(resolved, (entry) => entry.row, existing);

  const imported = await persistTransactions(userId, toWrite);
  return {
    imported,
    excluded: toWrite.filter((r) => r.row.excludeFromBudget).length,
    uncategorized: toWrite.filter((r) => r.categoryId === null && needsSuggestion(r.row)).length,
    reconciled,
    accounts: accountIdByName.size,
    aiCategorized,
  };
}

/** Parse a CSV, resolve it, and upsert for a user in one shot. Shared by the
 *  `db:import` script; the web UI splits derive (preview) and persist (import)
 *  across the review stepper. */
export async function runImport(
  userId: string,
  csvText: string,
  mapping: ImportMapping,
  categoryMap: Record<string, SproutCategoryKey>,
  options: ImportOptions = {},
): Promise<ImportSummary> {
  const { rows, aiCategorized } = await deriveResolvedRows(
    userId,
    csvText,
    mapping,
    categoryMap,
    options,
  );
  return persistResolvedRows(userId, rows, aiCategorized);
}

/** Derive the review rows for the stepper's Review step: resolve categories
 *  (running the AI fallback on still-uncategorized merchants) and flag which
 *  rows a prior capture would reconcile away — all **without writing**. The
 *  result is cached per file+mapping signature so re-opening Review never
 *  re-runs (and re-charges for) the AI pass. */
export async function previewImport(
  userId: string,
  csvText: string,
  mapping: ImportMapping,
  categoryMap: Record<string, SproutCategoryKey>,
  options: ImportOptions = {},
): Promise<ImportPreview> {
  const aiCategorize = options.aiCategorize === true;
  const { rules, records, earlier } = await loadPersonalKnowledge(userId);
  const signature = previewSignature({
    userId,
    csv: csvText,
    mapping,
    categoryMap,
    aiCategorize,
    // A correction or a new rule must show the next time this file is reviewed.
    scope: JSON.stringify([rules, records, earlier]),
  });
  const cached = getCachedPreview(signature);
  if (cached) return cached;

  const { rows, aiCategorized } = await deriveResolvedRows(
    userId,
    csvText,
    mapping,
    categoryMap,
    { aiCategorize },
    merchantCategorizer(rules, records, earlier),
  );
  const existing = await loadExisting(userId);
  const preview: ImportPreview = { rows: buildReviewRows(rows, existing), aiCategorized };
  setCachedPreview(signature, preview);
  return preview;
}

/** The user's own category and income-source ids, for validating the client's
 *  edited rows at the final-import trust boundary (a confirmed row may only
 *  reference the user's own category / income source). */
export async function loadOwnedImportIds(
  userId: string,
): Promise<{ categoryIds: Set<string>; incomeSourceIds: Set<string> }> {
  const db = getDb();
  const [cats, sources] = await Promise.all([
    db.select({ id: categories.id }).from(categories).where(eq(categories.userId, userId)),
    db.select({ id: incomeSources.id }).from(incomeSources).where(eq(incomeSources.userId, userId)),
  ]);
  return {
    categoryIds: new Set(cats.map((c) => c.id)),
    incomeSourceIds: new Set(sources.map((s) => s.id)),
  };
}

/** What a CSV row could duplicate: channel captures, and everything the bank has
 *  reported, including what waits in Check these or was deleted or left out. */
async function loadExisting(userId: string): Promise<ReconcileCandidate[]> {
  const db = getDb();
  const [captures, synced] = await Promise.all([
    db
      .select({
        id: transactions.id,
        amountCents: transactions.amountCents,
        occurredAt: transactions.occurredAt,
      })
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), inArray(transactions.source, ["whatsapp", "siri"])),
      ),
    db
      .select({
        id: bankTransactions.id,
        transactionId: bankTransactions.transactionId,
        amountCents: bankTransactions.amountCents,
        occurredOn: bankTransactions.occurredOn,
        bankMerchant: bankTransactions.merchant,
      })
      .from(bankTransactions)
      .where(eq(bankTransactions.userId, userId)),
  ]);
  // A capture the bank also reported is one purchase, so it may absorb one row only.
  const captured = new Set(captures.map((row) => row.id));
  return [
    ...captures,
    ...synced
      .filter((row) => !captured.has(row.transactionId ?? ""))
      .map(({ occurredOn, transactionId: _transactionId, ...row }) => ({
        ...row,
        occurredAt: ledgerDay(occurredOn),
      })),
  ];
}

/** Ask Claude to categorize the still-uncategorized merchants and fill the
 *  answers into `resolved` in place. No DB writes here. Returns how many
 *  distinct merchants it resolved. */
async function fillAiCategories(
  resolved: DerivedRow[],
  idByName: ReadonlyMap<string, string>,
): Promise<number> {
  const missing = resolved.filter(
    (entry) => entry.categoryId === null && needsSuggestion(entry.row),
  );
  const answers = await aiMerchantCategories(
    missing.map((entry) => entry.row.merchant),
    idByName,
  );
  for (const entry of missing) {
    const categoryId = answers.get(merchantKey(entry.row.merchant));
    if (!categoryId) continue;
    entry.categoryId = categoryId;
    entry.categorySource = "ai";
  }
  return answers.size;
}
