import { createHash } from "node:crypto";

/** Deterministic per-source-row key so re-imports upsert instead of insert.
 *  `occurrence` disambiguates genuinely-identical charges on the same day (e.g.
 *  two identical Uber Eats orders) so real source-duplicates are preserved. */
export function externalId(input: {
  occurredAt: string;
  merchant: string;
  amountCents: number;
  sourceAccount: string | null;
  occurrence: number;
}): string {
  const key = [
    input.occurredAt,
    input.merchant.toLowerCase().trim(),
    String(input.amountCents),
    (input.sourceAccount ?? "").toLowerCase().trim(),
    String(input.occurrence),
  ].join("|");
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

/** The fields an external id is derived from. */
export interface ExternalIdFields {
  occurredAt: string;
  merchant: string;
  amountCents: number;
  sourceAccount: string | null;
}

/** Assign each row a dedupe `externalId`, disambiguating genuinely-identical
 *  charges with a per-key occurrence counter (same logic as the pipeline, but
 *  usable at persist time too — so ids recompute correctly after the user edits
 *  a row's merchant/amount/date in the review step). Pure. */
export function assignExternalIds<T extends ExternalIdFields>(
  rows: readonly T[],
): (T & { externalId: string })[] {
  const occurrences = new Map<string, number>();
  return rows.map((row) => {
    const key = [
      row.occurredAt,
      row.merchant.toLowerCase().trim(),
      String(row.amountCents),
      (row.sourceAccount ?? "").toLowerCase().trim(),
    ].join("|");
    const occurrence = occurrences.get(key) ?? 0;
    occurrences.set(key, occurrence + 1);
    return { ...row, externalId: externalId({ ...row, occurrence }) };
  });
}
