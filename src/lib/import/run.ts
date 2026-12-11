import { categoryIdsByLabel, categoryLabel } from "@/lib/categories/labels";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../db";
import { categories, incomeSources, transactions } from "../../db/schema";
import { categorizeMerchants } from "./ai-categorize";
import {
  resolveCategoryKey,
  resolveUserCategoryId,
  resolvePresetCategoryId,
  type SproutCategoryKey,
} from "./category-map";
import { assignExternalIds } from "./dedupe";
import {
  loadMerchantRules,
  normalizeMerchant,
  saveMerchantRules,
  type MerchantRuleInput,
} from "./merchant-rules";
import { persistTransactions, upsertAccount, type ResolvedRow } from "./persist";
import { partitionReconciled, type ReconcileCandidate } from "./reconcile";
import { buildImportRows } from "./pipeline";
import { getCachedPreview, previewSignature, setCachedPreview } from "./preview-cache";
import { readCsv } from "./read-csv";
import { buildReviewRows } from "./review";
import type { DerivedRow, ImportMapping, ImportPreview, ImportSummary } from "./types";

export { KEY_TO_NAME } from "./category-map";

export interface ImportOptions {
  /** Run the Claude fallback for merchants left uncategorized after the static
   *  map + cached merchant rules. Best-effort; never blocks the import. */
  aiCategorize?: boolean;
}

/** What `deriveResolvedRows` returns: the resolved (but unwritten) rows, plus
 *  the AI fallback's outcome so the caller can both report it and cache the
 *  learned rules at persist time. */
export interface DeriveResult {
  rows: DerivedRow[];
  /** Distinct merchant patterns the AI fallback resolved this run. */
  aiCategorized: number;
  /** Merchant rules the AI produced, to save only once the rows are persisted. */
  aiRules: MerchantRuleInput[];
}

/** Parse a CSV, map + classify + dedupe, and resolve each row's category
 *  (layers 1–2, plus the optional AI layer 3) and income source — **without any
 *  writes**. This is the read-only half of an import: it powers the review
 *  preview and the `db:import` script, and feeds `persistResolvedRows`. */
export async function deriveResolvedRows(
  userId: string,
  csvText: string,
  mapping: ImportMapping,
  categoryMap: Record<string, SproutCategoryKey>,
  options: ImportOptions = {},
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

  // Layer 1 (static map) + layer 2 (cached merchant rules).
  const ruleByPattern = await loadMerchantRules(userId);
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
    if (categoryId === null && !row.excludeFromBudget) {
      const ruleId = ruleByPattern.get(normalizeMerchant(row.merchant)) ?? null;
      if (ruleId) {
        categoryId = ruleId;
        categorySource = "rule";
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

  // Layer 3 (AI fallback): categorize merchants still uncategorized, fill them
  // into this run's rows, and return the learned rules for the caller to cache.
  let aiCategorized = 0;
  let aiRules: MerchantRuleInput[] = [];
  if (options.aiCategorize) {
    aiRules = await aiCategorizationRules(resolved, [...idByName.entries()]);
    aiCategorized = aiRules.length;
  }

  return { rows: resolved, aiCategorized, aiRules };
}

/** Upsert accounts, recompute dedupe ids from final (possibly edited) values,
 *  reconcile against prior channel captures, persist, and cache merchant rules.
 *  This is the write half of an import — shared by `runImport` and the final
 *  `POST /api/import` of the review stepper. */
export async function persistResolvedRows(
  userId: string,
  derived: DerivedRow[],
  merchantRules: MerchantRuleInput[] = [],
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

  // Reconcile against prior channel captures (WhatsApp/Siri): a purchase both
  // captured and present in this CSV is skipped, so it isn't double-counted
  // (plans/008). Manual/imported rows aren't reconciliation candidates.
  const captures = await loadChannelCaptures(userId);
  const { toWrite, reconciled } = partitionReconciled(
    resolved,
    (entry) => ({ amountCents: entry.row.amountCents, occurredAt: entry.row.occurredAt }),
    captures,
  );

  const imported = await persistTransactions(userId, toWrite);
  await saveMerchantRules(userId, merchantRules);
  return {
    imported,
    excluded: toWrite.filter((r) => r.row.excludeFromBudget).length,
    uncategorized: toWrite.filter((r) => r.categoryId === null && !r.row.excludeFromBudget).length,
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
  const { rows, aiRules, aiCategorized } = await deriveResolvedRows(
    userId,
    csvText,
    mapping,
    categoryMap,
    options,
  );
  return persistResolvedRows(userId, rows, aiRules, aiCategorized);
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
  const signature = previewSignature({ userId, csv: csvText, mapping, categoryMap, aiCategorize });
  const cached = getCachedPreview(signature);
  if (cached) return cached;

  const { rows, aiCategorized } = await deriveResolvedRows(userId, csvText, mapping, categoryMap, {
    aiCategorize,
  });
  const captures = await loadChannelCaptures(userId);
  const preview: ImportPreview = { rows: buildReviewRows(rows, captures), aiCategorized };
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

/** Prior channel captures (WhatsApp/Siri) for reconciliation — just the money +
 *  time needed to spot a CSV row that duplicates one. */
async function loadChannelCaptures(userId: string): Promise<ReconcileCandidate[]> {
  const db = getDb();
  return db
    .select({
      id: transactions.id,
      amountCents: transactions.amountCents,
      occurredAt: transactions.occurredAt,
    })
    .from(transactions)
    .where(
      and(eq(transactions.userId, userId), inArray(transactions.source, ["whatsapp", "siri"])),
    );
}

/** Ask Claude to categorize the still-uncategorized merchants, fill the results
 *  into `resolved` in place, and return the learned rules so the caller can
 *  cache them at persist time. No DB writes here. Returns one rule per distinct
 *  merchant pattern the AI resolved. */
async function aiCategorizationRules(
  resolved: DerivedRow[],
  categoryEntries: [string, string][],
): Promise<MerchantRuleInput[]> {
  // One representative merchant name per normalized pattern still missing a
  // category (skip internal moves — they're intentionally uncategorized).
  const displayByPattern = new Map<string, string>();
  for (const { row, categoryId } of resolved) {
    if (categoryId !== null || row.excludeFromBudget) continue;
    const pattern = normalizeMerchant(row.merchant);
    if (pattern && !displayByPattern.has(pattern)) displayByPattern.set(pattern, row.merchant);
  }
  if (displayByPattern.size === 0) return [];

  const idByName = new Map(categoryEntries);
  const nameByDisplay = await categorizeMerchants(
    [...displayByPattern.values()],
    [...idByName.keys()],
  );

  // Map each resolved merchant back to its pattern → categoryId.
  const idByPattern = new Map<string, string>();
  const rules: MerchantRuleInput[] = [];
  for (const [pattern, display] of displayByPattern) {
    const categoryName = nameByDisplay.get(display);
    const categoryId = categoryName ? idByName.get(categoryName) : undefined;
    if (!categoryId) continue;
    idByPattern.set(pattern, categoryId);
    // `display` is a real merchant string for this pattern — store it as the
    // readable label so the rules manager shows "Amazon", not "AMAZON".
    rules.push({ pattern, categoryId, source: "ai", label: display });
  }

  for (const entry of resolved) {
    if (entry.categoryId !== null || entry.row.excludeFromBudget) continue;
    const categoryId = idByPattern.get(normalizeMerchant(entry.row.merchant));
    if (categoryId) {
      entry.categoryId = categoryId;
      entry.categorySource = "ai";
    }
  }

  return rules;
}
