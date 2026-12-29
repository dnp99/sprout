"use client";

import { useShallow } from "zustand/react/shallow";
import { DEFAULT_ENTITY_SYMBOL } from "@/components/ui/entity-symbol-catalog";
import { suggestedCategories } from "@/lib/categories/suggestions";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { groupHistory, personalHistory } from "@/lib/rules/history";
import { useStore } from "@/state/store";

/** A category's own accent: user data, not a theme colour. */
const NEW_CATEGORY_COLOR = "#c98a5a";

/** What the category menu needs from Personal: suggestions for a merchant, worked
 *  out only when a menu opens, and how to add a category. */
export function usePersonalCategoryMenu() {
  const { categories, transactions, saveCategory } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      saveCategory: s.saveCategory,
    })),
  );
  return {
    suggest: (merchant: string, current: string) =>
      suggestedCategories({
        merchant,
        current,
        records: personalHistory(transactions),
        offered: new Set(categories.map((category) => category.id)),
      }),
    create: (name: string) =>
      saveCategory({
        name,
        emoji: DEFAULT_ENTITY_SYMBOL,
        color: NEW_CATEGORY_COLOR,
        monthlyBudgetCents: 0,
        budgetGroup: "flexible",
      }),
  };
}

/** The same suggestions from a group's shared records. */
export function groupCategorySuggestions(data: GroupSnapshot, merchant: string, current: string) {
  const { categories } = data;
  return suggestedCategories({
    merchant,
    current,
    records: groupHistory(data.reportEntries ?? data.entries ?? [], categories),
    offered: new Set(categories.filter((c) => !c.archived).map((c) => c.id)),
  });
}

export const newGroupCategory = (name: string): GroupOperation => ({
  type: "category",
  name,
  emoji: "🏷️",
  color: NEW_CATEGORY_COLOR,
  archived: false,
});
