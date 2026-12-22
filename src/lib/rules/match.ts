import { normalizeMerchant } from "@/lib/import/normalize";

/** True when a merchant normalizes to the rule's pattern. */
export function ruleMatches(merchant: string, pattern: string): boolean {
  return normalizeMerchant(merchant) === pattern;
}

/** Existing expenses a rule would change: same normalized merchant and not
 *  already in the rule's category. Callers pass the expenses their ledger lets a
 *  rule touch. Shared by the "recategorize N" count in Settings and by both
 *  ledgers' writes, so the count is always what happens. */
export function rowsToRecategorize<T extends { merchant: string; categoryId?: string | null }>(
  expenses: readonly T[],
  pattern: string,
  categoryId: string,
): T[] {
  if (!pattern || !categoryId) return [];
  return expenses.filter(
    (row) => row.categoryId !== categoryId && ruleMatches(row.merchant, pattern),
  );
}
