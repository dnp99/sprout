import type { EarlierAnswer, HistoryRecord } from "@/lib/rules/history";

/** A category a rule can point to, with its full "Parent / Child" label. */
export interface RuleCategory {
  id: string;
  label: string;
  emoji: string;
  color?: string;
}

export interface RuleItem {
  id: string;
  pattern: string;
  label: string | null;
  categoryId: string | null;
}

export interface RuleDraft {
  id?: string;
  merchant: string;
  categoryId: string;
  /** Also recategorize the existing expenses this rule matches. */
  apply: boolean;
}

/** What each ledger hands the shared screen; it owns no data of its own. */
export interface CategoryRulesProps {
  categories: RuleCategory[];
  rules: RuleItem[];
  /** Categorized expenses, newest first: what learning is worked out from. */
  history: HistoryRecord[];
  /** Personal only: answers older versions saved, found by searching. */
  earlier?: EarlierAnswer[];
  /** Expenses a rule may recategorize, including uncategorized ones. */
  expenses: { merchant: string; categoryId?: string | null }[];
  /** Resolves with how many existing records changed; rejects with a message. */
  onSave: (draft: RuleDraft) => Promise<number>;
  onDelete: (id: string) => Promise<void>;
  loading?: boolean;
  disabled?: boolean;
  /** A shared ledger adds who the rules belong to and what applying affects. */
  shared?: boolean;
}

/** Older rules only kept the ALL-CAPS match key, so make that readable. */
export function ruleName(rule: Pick<EarlierAnswer, "label" | "pattern">): string {
  return rule.label || rule.pattern.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}
