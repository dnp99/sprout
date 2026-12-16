import { useMemo } from "react";
import { useStore } from "@/state/store";
import {
  entryQuickPicks,
  type QuickPickCategory,
  type QuickPickRecord,
} from "@/lib/transactions/suggestions";

/** Memoized Frequent / Recent chips for an add or edit form. Callers must pass
 * stable `records` and `categories` (memoize any mapping) so this stays cheap. */
export function useEntryQuickPicks(
  records: ReadonlyArray<QuickPickRecord>,
  categories: ReadonlyArray<QuickPickCategory>,
  withCategories: boolean,
) {
  return useMemo(
    () => entryQuickPicks({ records, categories, withCategories }),
    [records, categories, withCategories],
  );
}

/** Personal ledger quick-picks, read straight from the store so Add and Edit
 * derive their chips identically. */
export function usePersonalQuickPicks(withCategories: boolean) {
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const records = useMemo(
    () =>
      transactions.map((t) => ({
        categoryId: t.categoryId,
        kind: t.kind,
        merchant: t.merchant,
        date: t.occurredAt,
      })),
    [transactions],
  );
  return useEntryQuickPicks(records, categories, withCategories);
}
