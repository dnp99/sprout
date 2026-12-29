import { merchantKey } from "@/lib/import/normalize";
import type { HistoryRecord } from "@/lib/rules/history";
import { categoryLabel, type CategoryLabelNode } from "./labels";

/** Categories ordered by how often the records use them; ties go to the more
 *  recent one, since records arrive newest first. */
function byUse(records: readonly HistoryRecord[]): string[] {
  const counts = new Map<string, number>();
  for (const { categoryId } of records) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** The shortcuts at the top of the category menu: what this merchant was given
 *  before, then what the ledger uses most. The current category is left out,
 *  as it is already chosen. */
export function suggestedCategories({
  merchant,
  records,
  offered,
  current,
  limit = 3,
}: {
  merchant: string;
  /** Newest first, as `personalHistory` and `groupHistory` return them. */
  records: readonly HistoryRecord[];
  /** Ids the menu lists; anything else was deleted or archived. */
  offered: ReadonlySet<string>;
  current: string;
  limit?: number;
}): string[] {
  const key = merchantKey(merchant);
  const same = key ? records.filter((record) => merchantKey(record.merchant) === key) : [];
  return [...new Set([...byUse(same), ...byUse(records)])]
    .filter((id) => id !== current && offered.has(id))
    .slice(0, limit);
}

/** Case and accents don't matter when looking for a category: "epicerie" finds "Épicerie". */
const plain = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase();

/** Categories whose path contains the text. Names that start with it come first,
 *  because Enter picks the first match. */
export function matchingCategories<T extends CategoryLabelNode>(
  categories: readonly T[],
  query: string,
): T[] {
  const text = plain(query);
  const rank = (category: T) => {
    const name = plain(category.name);
    if (name.startsWith(text)) return 0;
    if (name.includes(text)) return 1;
    return plain(categoryLabel(categories, category)).includes(text) ? 2 : 3;
  };
  return categories
    .map((category) => ({ category, rank: rank(category) }))
    .filter((match) => match.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((match) => match.category);
}

/** The category that already has this name, so typing it again doesn't add a
 *  second one. A top-level category wins over a subcategory. */
export function categoryNamed<T extends CategoryLabelNode>(
  categories: readonly T[],
  name: string,
): T | undefined {
  const same = categories.filter((category) => plain(category.name) === plain(name));
  return same.find((category) => !category.parentId) ?? same[0];
}
