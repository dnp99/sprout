import { categoryLabel, type CategoryLabelNode } from "./categories/labels";
import { merchantSearch } from "./merchant-search";

/** The ⌘K window's results for either ledger. Pure: each ledger supplies its own
 * pages, categories and record search, so records match exactly as they do in
 * Transactions. */

export interface QuickPage {
  id: string;
  label: string;
}
export interface QuickCategory extends CategoryLabelNode {
  emoji: string;
}
export interface QuickRecord {
  id: string;
  name: string;
  emoji: string;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  amountCents: number;
}
export interface QuickResults {
  pages: QuickPage[];
  categories: (QuickCategory & { path: string })[];
  records: QuickRecord[];
  /** Every matching record, including those past the limit. */
  recordCount: number;
}

const CATEGORY_LIMIT = 5;
const RECORD_LIMIT = 8;

/** Names starting with the text come first; the given order decides the rest. */
function byName<T>(items: readonly T[], query: string, nameOf: (item: T) => string): T[] {
  const matches = merchantSearch(query);
  const start = query.toLowerCase();
  const rank = (item: T) => (nameOf(item).toLowerCase().startsWith(start) ? 0 : 1);
  return items.filter((item) => matches(nameOf(item))).sort((a, b) => rank(a) - rank(b));
}

/** Without text, only the pages: a list of places to go. */
export function quickSearch(
  text: string,
  source: {
    pages: readonly QuickPage[];
    categories: readonly QuickCategory[];
    /** Newest first, matched by the ledger's own Transactions search. */
    findRecords: (query: string) => QuickRecord[];
  },
): QuickResults {
  const query = text.trim();
  if (!query) return { pages: [...source.pages], categories: [], records: [], recordCount: 0 };
  const records = source.findRecords(query);
  return {
    pages: byName(source.pages, query, (page) => page.label),
    categories: byName(source.categories, query, (category) => category.name)
      .slice(0, CATEGORY_LIMIT)
      .map((category) => ({ ...category, path: categoryLabel(source.categories, category) })),
    records: records.slice(0, RECORD_LIMIT),
    recordCount: records.length,
  };
}

/** A parent opens with its subcategories: Transactions matches exact categories, so
 * the parent alone would leave out most of what it holds. */
export function categoryFamilyIds(
  categories: readonly Pick<QuickCategory, "id" | "parentId">[],
  id: string,
): string[] {
  return [id, ...categories.filter((row) => row.parentId === id).map((row) => row.id)];
}
