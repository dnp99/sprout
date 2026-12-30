"use client";

import { useState } from "react";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { CategoryDetailPanel } from "@/components/shared/CategoryDetailPanel";
import { ScreenHeader } from "@/components/ui/headers";
import { useCategoryPage } from "@/hooks/useCategoryPage";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

export function CategoryDetail() {
  const t = useTranslations("mobile");
  const { categoryId, own, goMobile, openTransaction, returnTo } = useStore(
    useShallow((s) => ({
      categoryId: s.categories.some((c) => c.id === s.selectedCategoryId)
        ? s.selectedCategoryId
        : s.categories[0]?.id,
      own: s.selectedCategoryOwn,
      goMobile: s.goMobile,
      openTransaction: s.openTransaction,
      returnTo: s.categoryReturnTo,
    })),
  );
  const page = useCategoryPage(categoryId, own);
  const [editing, setEditing] = useState(false);

  if (!page) return null;

  if (editing) {
    return (
      <div className="px-4 pt-3">
        <ScreenHeader title={t("editCategory")} onBack={() => setEditing(false)} />
        <div className="mt-4">
          {/* After a save or delete, return to the category grid. */}
          <AddCategoryForm
            category={page.category}
            month={page.monthKey}
            onDone={() => goMobile("categories")}
          />
        </div>
      </div>
    );
  }

  return (
    <CategoryDetailPanel
      category={page.category}
      row={page.row}
      own={page.own}
      monthLabel={page.monthLabel}
      transactions={page.transactions}
      onBack={() => goMobile(returnTo)}
      onEdit={() => setEditing(true)}
      onOpenTransaction={openTransaction}
      className="px-4 pt-3"
    />
  );
}
