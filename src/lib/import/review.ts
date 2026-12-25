import { assignExternalIds } from "./dedupe";
import { findLikelyCaptureDuplicate, type ReconcileCandidate } from "./reconcile";
import type { DerivedRow, ReviewRow } from "./types";

/** Shape derived rows into the flat, serializable review rows the client edits.
 *  Each row's `clientId` is its recomputed dedupe id (unique within a preview,
 *  stable across re-fetches of the same file+mapping). `duplicate` marks rows
 *  that a prior channel capture or synced bank transaction would reconcile away — the same consume-one
 *  logic `persistResolvedRows` uses, so the preview's count matches the import.
 *  Pure — the DB read of captures happens in the caller. */
export function buildReviewRows(
  derived: DerivedRow[],
  captures: ReconcileCandidate[],
): ReviewRow[] {
  const ids = assignExternalIds(derived.map((d) => d.row));
  const pool = [...captures];
  return derived.map((d, i) => {
    const hit = pool.length
      ? findLikelyCaptureDuplicate(pool, {
          amountCents: d.row.amountCents,
          occurredAt: d.row.occurredAt,
          merchant: d.row.merchant,
        })
      : null;
    if (hit) {
      const idx = pool.findIndex((c) => c.id === hit.id);
      if (idx >= 0) pool.splice(idx, 1);
    }
    return {
      clientId: ids[i].externalId,
      merchant: d.row.merchant,
      amountCents: d.row.amountCents,
      occurredAt: d.row.occurredAt,
      kind: d.row.kind,
      excludeFromBudget: d.row.excludeFromBudget,
      sourceCategory: d.row.sourceCategory,
      suggestedCategoryId: d.categoryId,
      categorySource: d.categorySource,
      incomeSourceId: d.incomeSourceId,
      sourceAccount: d.row.sourceAccount,
      note: d.row.note,
      duplicate: hit !== null,
    };
  });
}
