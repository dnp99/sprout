import { merchantKey, normalizeMerchant } from "@/lib/import/normalize";

/** True when a merchant is the one a rule's pattern names. */
export function ruleMatches(merchant: string, pattern: string): boolean {
  const key = merchantKey(merchant);
  return !!key && key === merchantKey(pattern);
}

/** The saved rules for a merchant, the one with its exact spelling first. Rules
 *  saved before spellings were matched can hold a merchant twice. */
export function rulesForMerchant<T extends { pattern: string }>(
  rules: readonly T[],
  merchant: string,
): T[] {
  const exact = normalizeMerchant(merchant);
  return rules
    .filter((rule) => ruleMatches(merchant, rule.pattern))
    .sort((a, b) => Number(b.pattern === exact) - Number(a.pattern === exact));
}

/** Existing expenses a rule would change: same merchant and not
 *  already in the rule's category. Callers pass the expenses their ledger lets a
 *  rule touch. Shared by the "recategorize N" count in Settings and by both
 *  ledgers' writes, so the count is always what happens. */
export function rowsToRecategorize<T extends { merchant: string; categoryId?: string | null }>(
  expenses: readonly T[],
  pattern: string,
  categoryId: string,
): T[] {
  if (!pattern || !categoryId) return [];
  const key = merchantKey(pattern);
  return expenses.filter(
    (row) => row.categoryId !== categoryId && merchantKey(row.merchant) === key,
  );
}
