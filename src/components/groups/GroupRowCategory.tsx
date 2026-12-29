"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CategoryMenuButton } from "@/components/shared/CategoryMenuButton";
import { rowPickerClass } from "@/components/shared/InlineCategoryPicker";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { useToast } from "@/components/ui/Toast";
import { groupCategorySuggestions, newGroupCategory } from "@/hooks/useCategoryMenu";
import { orderGroupCategories } from "@/lib/groups/category-tree";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { GroupApiError } from "@/state/groups";
import { useStore } from "@/state/store";

/** Changes a group record's category from its row, as Personal rows do. An expense
 *  and its refunds share one category, so they change together. */
export function GroupRowCategory({
  entry,
  data,
  disabled,
  refresh,
}: {
  entry: GroupEntry;
  data: GroupSnapshot;
  disabled: boolean;
  refresh: (background?: boolean) => Promise<void>;
}) {
  const t = useTranslations("addFlow"),
    g = useTranslations("groups"),
    txns = useTranslations("txns");
  const { showToast } = useToast();
  const setCategory = useStore((s) => s.setGroupEntryCategory),
    save = useStore((s) => s.saveGroup);
  const [busy, setBusy] = useState(false);
  const value = entry.categoryId ?? "";
  const category = data.categories.find((item) => item.id === value);
  const quietly = () => refresh(true).catch(() => {});

  async function change(id: string, name: string) {
    setBusy(true);
    try {
      await setCategory(entry.id, id || null);
      showToast(txns("bulkCategoryChanged", { count: 1, category: name || txns("uncategorized") }));
      await quietly();
    } catch (error) {
      showToast(error instanceof Error ? error.message : g("failed"), "error");
      if (error instanceof GroupApiError && error.status === 409) await quietly();
    } finally {
      setBusy(false);
    }
  }
  return (
    <span
      // The row opens the record; its category opens the menu instead.
      onClick={(event) => event.stopPropagation()}
      className="relative inline-flex w-full max-w-full items-center"
    >
      <CategoryMenuButton
        categories={orderGroupCategories(data.categories).filter(
          (item) => !item.archived || item.id === value,
        )}
        value={value}
        onChange={(id, name) => void change(id, name)}
        label={t("category")}
        placeholder={category ? t("uncategorized") : t("categorize")}
        required={false}
        disabled={busy || disabled}
        suggest={() => groupCategorySuggestions(data, entry.merchant, value)}
        onCreate={async (name) => {
          const { id } = await save(newGroupCategory(name), data.group.id);
          // The record's change has to carry the revision this one left behind.
          await refresh(true);
          if (!id) throw new Error(g("failed"));
          return id;
        }}
        leading={
          category && <EntitySymbol emoji={category.emoji} color={category.color} size={16} />
        }
        className={rowPickerClass(!category)}
      />
    </span>
  );
}
