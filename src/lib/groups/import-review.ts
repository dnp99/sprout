import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { groupCategories, groupEntries } from "@/db/schema";
import { categoryIdsByLabel } from "@/lib/categories/labels";
import { categorizeMerchants } from "@/lib/import/ai-categorize";
import {
  normalizeCategoryLabel,
  resolveCategoryKey,
  resolvePresetCategoryId,
  resolveUserCategoryId,
} from "@/lib/import/category-map";
import { buildImportRows } from "@/lib/import/pipeline";
import { getCachedPreview, previewSignature, setCachedPreview } from "@/lib/import/preview-cache";
import { readCsv } from "@/lib/import/read-csv";
import { resolveImportSource } from "@/lib/import/request";
import type { CategorySource, ImportPreview } from "@/lib/import/types";
import { groupHistory, merchantCategorizer } from "@/lib/rules/history";
import { groupCategoryLabel } from "./category-tree";
import { groupContext } from "./context";
import { groupImportId, requireImportPayer } from "./import";
import {
  groupImportRowError,
  MAX_GROUP_IMPORT_BYTES,
  MAX_GROUP_IMPORT_ROWS,
} from "./import-preview";
import { readGroupRules } from "./merchant-rules";
import { GroupError, id, object } from "./validation";

/** Validate a dry-run request and keep only rows a group can store. Skipped rows
 *  are counted here because the final import never sees the file again. */
export function parseGroupImportPreview(value: unknown) {
  const body = object(value);
  if (
    typeof body.csv !== "string" ||
    !body.csv.trim() ||
    Buffer.byteLength(body.csv, "utf8") > MAX_GROUP_IMPORT_BYTES
  )
    throw new GroupError("Choose a CSV up to 8 MB.");
  let source;
  try {
    source = resolveImportSource({
      csv: body.csv,
      preset: body.preset,
      mapping: body.mapping,
      flipSigns: body.flipSigns,
    });
  } catch (error) {
    throw new GroupError(error instanceof Error ? error.message : "Invalid mapping.");
  }
  const records = readCsv(body.csv);
  if (records.length > MAX_GROUP_IMPORT_ROWS)
    throw new GroupError("Import at most 5,000 rows per file.");
  const valid = records.filter((row) => !groupImportRowError(row, source.mapping));
  if (!valid.length) throw new GroupError("No supported valid rows to import.");
  return {
    ...source,
    csv: body.csv,
    rows: buildImportRows(valid, source.mapping),
    skipped: records.length - valid.length,
    payer: body.payerId === null ? null : id(body.payerId),
    aiCategorize: body.aiCategorize === true,
  };
}

/** Dry-run a group import for the Review step: resolve categories from this
 *  group only, run the optional AI pass, and flag rows already imported for this
 *  payer. Writes nothing. Access is checked before the cache is read. */
export async function previewGroupImport(
  userId: string,
  groupId: string,
  input: ReturnType<typeof parseGroupImportPreview>,
): Promise<ImportPreview> {
  const { group, categories, rules, entries } = await getDb().transaction(async (tx) => {
    const { group } = await groupContext(tx, userId, groupId);
    if (group.archivedAt) throw new GroupError("This group is archived and read-only.", 409);
    await requireImportPayer(tx, groupId, input.payer);
    return {
      group,
      rules: await readGroupRules(tx, groupId),
      categories: await tx
        .select()
        .from(groupCategories)
        .where(and(eq(groupCategories.groupId, groupId), eq(groupCategories.archived, false))),
      entries: await tx
        .select({
          id: groupEntries.id,
          kind: groupEntries.kind,
          merchant: groupEntries.merchant,
          categoryId: groupEntries.categoryId,
          occurredOn: groupEntries.occurredOn,
          createdAt: groupEntries.createdAt,
          voidedAt: groupEntries.voidedAt,
        })
        .from(groupEntries)
        .where(eq(groupEntries.groupId, groupId)),
    };
  });
  // The revision changes with any category, rule or record edit, so a cached
  // preview can never carry stale suggestions or duplicate flags.
  const signature = previewSignature({
    userId,
    csv: input.csv,
    mapping: input.mapping,
    categoryMap: input.categoryMap,
    aiCategorize: input.aiCategorize,
    scope: `group:${groupId}:${group.revision}:${input.payer ?? "shared"}`,
  });
  const cached = getCachedPreview(signature);
  if (cached) return cached;

  const byName = categoryIdsByLabel(categories);
  const existing = new Set(entries.map((entry) => entry.id));
  const history = groupHistory(
    entries.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })),
    categories,
  );
  const known = merchantCategorizer(rules, history);
  const resolve = (row: (typeof input.rows)[number]): [string | null, CategorySource] => {
    // Group income has no expense category.
    if (row.kind === "income") return [null, null];
    const explicit = resolveUserCategoryId(row.sourceCategory, byName);
    if (explicit) return [explicit, "explicit"];
    const key = resolveCategoryKey(row.sourceCategory, input.categoryMap);
    const preset = key ? resolvePresetCategoryId(key, byName) : null;
    if (preset) return [preset, "preset"];
    const match = known(row.merchant);
    return match ? [match.categoryId, match.source] : [null, null];
  };
  const rows = input.rows.map((row) => {
    const [suggestedCategoryId, categorySource] = resolve(row);
    return {
      // Also the dedupe identity the final import sends back (see importGroup).
      clientId: row.externalId,
      merchant: row.merchant,
      amountCents: row.amountCents,
      occurredAt: row.occurredAt,
      kind: row.kind,
      excludeFromBudget: false,
      sourceCategory: row.sourceCategory,
      suggestedCategoryId,
      categorySource,
      incomeSourceId: null,
      sourceAccount: row.sourceAccount,
      note: row.note,
      duplicate: existing.has(groupImportId(groupId, input.payer, row.externalId)),
    };
  });

  let aiCategorized = 0;
  // Rows that are already imported are skipped on save, so don't pay for them.
  const missing = rows.filter(
    (row) => row.kind === "expense" && !row.suggestedCategoryId && !row.duplicate,
  );
  if (input.aiCategorize && missing.length) {
    const names = await categorizeMerchants(
      [...new Set(missing.map((row) => row.merchant))],
      categories.map((category) => groupCategoryLabel(categories, category.id)),
    );
    for (const row of missing) {
      const match = byName.get(normalizeCategoryLabel(names.get(row.merchant) ?? ""));
      if (!match) continue;
      row.suggestedCategoryId = match;
      row.categorySource = "ai";
      aiCategorized++;
    }
  }
  const preview: ImportPreview = { rows, aiCategorized, skipped: input.skipped };
  setCachedPreview(signature, preview);
  return preview;
}
