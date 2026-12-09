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
