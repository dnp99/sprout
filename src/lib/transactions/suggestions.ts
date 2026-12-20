/** Quick-pick suggestions for the add/edit transaction form: the categories a
 * person uses most and the merchants they entered most recently. Both are pure
 * so the Personal and Group ledgers derive them the same way from their own
 * records, and so the form component stays presentational. */

/** Category ids ordered by how often they appear, most-used first; ties keep the
 * order first seen. Income rows are skipped — they categorize by source, not by a
 * spending category. */
export function frequentCategoryIds(
  records: ReadonlyArray<{ categoryId?: string | null; kind?: string }>,
  limit = 4,
): string[] {
  const counts = new Map<string, number>();
  const firstSeen = new Map<string, number>();
  let seen = 0;
  for (const record of records) {
    if (record.kind === "income") continue;
    const id = record.categoryId;
    if (!id) continue;
    if (!firstSeen.has(id)) firstSeen.set(id, seen++);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.keys()]
    .sort((a, b) => counts.get(b)! - counts.get(a)! || firstSeen.get(a)! - firstSeen.get(b)!)
    .slice(0, limit);
}

/** Distinct merchant names, the most recently used first. Names are compared
 * case-insensitively but returned with the spelling of their latest use. */
export function recentMerchantNames(
  records: ReadonlyArray<{ merchant?: string | null; date: string }>,
  limit = 3,
): string[] {
  const latest = new Map<string, { name: string; date: string }>();
  for (const record of records) {
    const name = record.merchant?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const prev = latest.get(key);
    if (!prev || record.date > prev.date) latest.set(key, { name, date: record.date });
  }
  return [...latest.values()]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit)
    .map((entry) => entry.name);
}

/** Category each merchant was last filed under, keyed by lowercased name. */
export function lastCategoryByMerchant(
  records: ReadonlyArray<QuickPickRecord>,
): Map<string, string> {
  const latest = new Map<string, { id: string; date: string }>();
  for (const { merchant, categoryId, kind, date } of records) {
    const key = merchant?.trim().toLowerCase();
    if (!key || !categoryId || kind === "income") continue;
    const previous = latest.get(key);
    if (!previous || date > previous.date) latest.set(key, { id: categoryId, date });
  }
  return new Map([...latest].map(([key, value]) => [key, value.id]));
}

/** A ledger record reduced to what quick-picks need, so Personal transactions
 * and Group entries (which name their date field differently) share one path. */
export interface QuickPickRecord {
  categoryId?: string | null;
  kind?: string;
  merchant?: string | null;
  date: string;
}

export interface QuickPickCategory {
  id: string;
  name: string;
  emoji: string;
  parentId?: string | null;
  archived?: boolean;
}

/** Frequent-category and recent-merchant chips for the add/edit form.
 * `withCategories` is false for income, which categorizes by source and so has
 * no category chips; archived categories are never suggested. Both ledgers call
 * this with their own records, so the rules exist once. */
export function entryQuickPicks({
  records,
  categories,
  withCategories,
}: {
  records: ReadonlyArray<QuickPickRecord>;
  categories: ReadonlyArray<QuickPickCategory>;
  withCategories: boolean;
}) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const frequentCategories = withCategories
    ? frequentCategoryIds(records)
        .map((id) => byId.get(id))
        .filter((category): category is QuickPickCategory => !!category && !category.archived)
        .map(({ id, name, emoji, parentId }) => ({ id, name, emoji, parentId }))
    : undefined;
  const byMerchant = withCategories ? lastCategoryByMerchant(records) : undefined;
  const categoryForMerchant = byMerchant
    ? (merchant: string) => {
        const category = byId.get(byMerchant.get(merchant.trim().toLowerCase()) ?? "");
        return category && !category.archived ? category.id : undefined;
      }
    : undefined;
  return {
    frequentCategories,
    categoryForMerchant,
    recentMerchants: recentMerchantNames(records, 8),
  };
}
