import { applyMapping } from "./apply-mapping";
import { classify } from "./classify";
import { assignExternalIds } from "./dedupe";
import type { ImportMapping, ImportRow } from "./types";

/** Turn source records into fully-processed import rows: map columns → classify
 *  → assign a dedupe key (with an occurrence counter for same-key duplicates).
 *  Rows missing a merchant or date are dropped. Pure — no DB access. */
export function buildImportRows(
  records: Record<string, string>[],
  mapping: ImportMapping,
): ImportRow[] {
  const classified = [];
  for (const record of records) {
    const base = applyMapping(record, mapping);
    if (!base.merchant || !base.occurredAt) continue;

    const { kind, excludeFromBudget } = classify(
      base.sourceCategory,
      base.amountCents,
      base.merchant,
      base.sourceTransactionType,
    );
    classified.push({ ...base, kind, excludeFromBudget });
  }

  return assignExternalIds(classified) as ImportRow[];
}
