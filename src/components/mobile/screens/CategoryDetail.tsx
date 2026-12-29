"use client";

import { useState } from "react";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { CategoryDetailPanel } from "@/components/shared/CategoryDetailPanel";
import { ScreenHeader } from "@/components/ui/headers";
import { useMonthBudget } from "@/hooks/useMonthBudget";
import { useFormatters } from "@/i18n/useFormatters";
import { categoryPageRow } from "@/lib/budget-view";
import { filterTransactions, sortTransactions } from "@/lib/search";
import { resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

export function CategoryDetail() {
  const t = useTranslations("mobile");
  const fmt = useFormatters();
  const {
    categories,
    transactions,
    viewMonthKey,
    selectedCategoryId,
    own,
    goMobile,
    openTransaction,
    returnTo,
  } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      viewMonthKey: s.viewMonthKey,
      selectedCategoryId: s.selectedCategoryId,
      own: s.selectedCategoryOwn,
      goMobile: s.goMobile,
      openTransaction: s.openTransaction,
      returnTo: s.categoryReturnTo,
    })),
  );
  const category = categories.find((c) => c.id === selectedCategoryId) ?? categories[0];
  // The month chosen on Budget, so the page agrees with the row that was pressed.
  const monthKey = resolveViewMonth(viewMonthKey, transactions);
  const { budgets } = useMonthBudget(monthKey);
  // A parent lists its subcategories' transactions too, like the total above them.
  const categoryIds = categories
    .filter((c) => c === category || (!own && c.parentId === category?.id))
    .map((c) => c.id);
  const txns = category
    ? sortTransactions(filterTransactions(transactions, { categoryIds, monthKey }), "date", "desc")
    : [];
  const [editing, setEditing] = useState(false);

  if (!category) return null;

  if (editing) {
    return (
      <div className="px-4 pt-3">
        <ScreenHeader title={t("editCategory")} onBack={() => setEditing(false)} />
        <div className="mt-4">
          {/* After a save or delete, return to the category grid. */}
          <AddCategoryForm
            category={category}
            month={monthKey}
            onDone={() => goMobile("categories")}
          />
        </div>
      </div>
    );
  }

  return (
    <CategoryDetailPanel
      category={category}
      row={categoryPageRow(category, { categories, budgets, transactions, monthKey, own })}
      own={own}
      monthLabel={fmt.monthKey(monthKey)}
      transactions={txns}
      onBack={() => goMobile(returnTo)}
      onEdit={() => setEditing(true)}
      onOpenTransaction={openTransaction}
      className="px-4 pt-3"
    />
  );
}
