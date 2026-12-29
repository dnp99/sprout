export interface CategorySpending {
  /** Null gathers records without a category. */
  categoryId: string | null;
  spentCents: number;
}

/** The categories with the most spending, largest first. Refunds and repayments reduce
 * their category; one they cancel out entirely is left off. `keep` stays listed below the limit. */
export function topSpending(
  rows: CategorySpending[],
  limit = 5,
  keep?: string,
): CategorySpending[] {
  const totals = new Map<string | null, number>();
  for (const { categoryId, spentCents } of rows)
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + spentCents);
  return [...totals]
    .map(([categoryId, spentCents]) => ({ categoryId, spentCents }))
    .filter((row) => row.spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents)
    .filter((row, index) => index < limit || (!!keep && row.categoryId === keep));
}
