"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchCategoryRules, type SavedCategoryRules } from "@/lib/api";
import type { GroupSnapshot } from "@/lib/groups/dto";
import {
  groupHistory,
  merchantCategorizer,
  personalHistory,
  type EarlierAnswer,
  type HistoryRecord,
  type KnownCategory,
  type MerchantRule,
} from "@/lib/rules/history";
import { useStore } from "@/state/store";

/** What a new record's merchant says about its category, without asking AI. */
export type CategoryLookup = (merchant: string) => KnownCategory | undefined;

interface OfferedCategory {
  id: string;
  archived?: boolean;
}

/** The order imports follow, limited to categories the form can still offer. */
export function categoryLookup(
  categories: readonly OfferedCategory[],
  rules: readonly MerchantRule[],
  records: readonly HistoryRecord[],
  earlier?: readonly EarlierAnswer[],
): CategoryLookup {
  const offered = new Set(categories.filter((c) => !c.archived).map((c) => c.id));
  const known = merchantCategorizer(rules, records, earlier);
  return (merchant) => {
    const found = known(merchant);
    return found && offered.has(found.categoryId) ? found : undefined;
  };
}

/** Personal's lookup. Rules aren't part of the app's normal load, so they are
 *  read when the form opens; until then, or if that fails, history answers. */
export function usePersonalCategoryLookup(): CategoryLookup {
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const [saved, setSaved] = useState<SavedCategoryRules>();
  useEffect(() => {
    const controller = new AbortController();
    fetchCategoryRules(controller.signal).then(
      (loaded) => {
        if (!controller.signal.aborted) setSaved(loaded);
      },
      // Autofill is a convenience, so a failure is not worth an error message.
      () => {},
    );
    return () => controller.abort();
  }, []);
  return useMemo(
    () =>
      categoryLookup(categories, saved?.rules ?? [], personalHistory(transactions), saved?.earlier),
    [categories, transactions, saved],
  );
}

/** A group's lookup, from the rules and full ledger its snapshot carries. */
export function useGroupCategoryLookup(data: GroupSnapshot): CategoryLookup {
  const { categories, merchantRules } = data;
  const entries = data.reportEntries ?? data.entries;
  return useMemo(
    () => categoryLookup(categories, merchantRules ?? [], groupHistory(entries ?? [], categories)),
    [categories, merchantRules, entries],
  );
}
