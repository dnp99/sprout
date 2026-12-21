import { formatBudgetInput, parseMoneyInput } from "@/lib/format";
import type { AppLocale } from "@/lib/locale";

/** Typed-but-unsaved amounts, by category or income source id. An id is absent
 *  until its field is edited, so untouched fields keep following saved data. */
export type AmountDrafts = Record<string, string>;

/** Cents for a typed amount. Blank and zero both mean "not budgeted"; `null`
 *  means unreadable, which must block Save rather than quietly become $0. */
export function parseAmountDraft(text: string, locale: AppLocale): number | null {
  if (/^[\s0.,$]*$/.test(text)) return 0;
  return parseMoneyInput(text, locale);
}

/** The text an amount field shows: the draft while there is one, else saved. */
export function amountText(
  drafts: AmountDrafts,
  id: string,
  savedCents: number,
  locale: AppLocale,
): string {
  return drafts[id] ?? formatBudgetInput(savedCents, locale);
}

export interface ResolvedAmounts {
  /** Every id with its current cents; an unreadable draft counts as zero. */
  cents: Record<string, number>;
  /** Only the ids whose value differs from what is saved. */
  changed: Record<string, number>;
  invalid: string[];
}

/** Combine saved amounts with drafts. Drafts for ids that no longer exist (a
 *  category deleted while editing) are ignored. */
export function resolveAmounts(
  saved: Record<string, number>,
  drafts: AmountDrafts,
  locale: AppLocale,
): ResolvedAmounts {
  const result: ResolvedAmounts = { cents: {}, changed: {}, invalid: [] };
  for (const [id, savedCents] of Object.entries(saved)) {
    const draft = drafts[id];
    const parsed = draft === undefined ? savedCents : parseAmountDraft(draft, locale);
    if (parsed === null) result.invalid.push(id);
    result.cents[id] = parsed ?? 0;
    if (parsed !== null && parsed !== savedCents) result.changed[id] = parsed;
  }
  return result;
}

export interface BudgetTreeNode<T> {
  root: T;
  children: T[];
  /** The root's own amount plus its children's: allocations are independent, so
   *  a parent's amount never already includes them. */
  totalCents: number;
}

/** Two-level budget groups in the ledger's own category order. A child whose
 *  parent is missing (deleted or archived) is shown as its own top-level row. */
export function buildBudgetTree<T extends { id: string; parentId?: string | null }>(
  categories: readonly T[],
  cents: Record<string, number>,
): BudgetTreeNode<T>[] {
  const ids = new Set(categories.map((category) => category.id));
  return categories
    .filter((category) => !category.parentId || !ids.has(category.parentId))
    .map((root) => {
      const children = categories.filter((category) => category.parentId === root.id);
      return {
        root,
        children,
        totalCents: [root, ...children].reduce((sum, node) => sum + (cents[node.id] ?? 0), 0),
      };
    });
}
