"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import type { NavIconId } from "@/components/shared/nav-icons";
import { QuickSearch, type QuickSearchSource } from "@/components/shared/QuickSearch";
import { useQuickSearchShortcut } from "@/hooks/useQuickSearchShortcut";
import { groupCategoryLabel, orderGroupCategories } from "@/lib/groups/category-tree";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import {
  groupEntryClassificationId,
  searchLedger,
  withGroupCategoryIds,
  type GroupLedgerFilters,
} from "@/lib/groups/search";
import { categoryFamilyIds } from "@/lib/quick-search";

/** ⌘K in a group. GroupApp owns where each choice leads, so its unsaved-changes
 * guard runs as it does for the rail. */
export function GroupQuickSearch({
  data,
  pages,
  disabled,
  ...actions
}: {
  data: GroupSnapshot | null;
  pages: { id: string; icon: NavIconId; label: string }[];
  disabled: boolean;
  onPage: (id: string) => void;
  onRecord: (entry: GroupEntry) => void;
  onFilter: (filters: GroupLedgerFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  useQuickSearchShortcut(
    !disabled && !!data,
    useCallback(() => setOpen(true), []),
  );
  return open && data ? (
    <GroupSearchWindow data={data} pages={pages} {...actions} onClose={() => setOpen(false)} />
  ) : null;
}

function GroupSearchWindow({
  data,
  pages,
  onPage,
  onRecord,
  onFilter,
  onClose,
}: Omit<Parameters<typeof GroupQuickSearch>[0], "data" | "disabled"> & {
  data: GroupSnapshot;
  onClose: () => void;
}) {
  const t = useTranslations("txns");
  const found = useMemo(() => {
    const entries = data.reportEntries ?? data.entries;
    const sources = new Map(data.incomeSources?.map((row) => [row.id, row.name]));
    const categories = new Map(data.categories.map((row) => [row.id, row]));
    return {
      entries,
      categories: orderGroupCategories(data.categories.filter((row) => !row.archived)),
      findRecords: (query: string) =>
        searchLedger(entries, "", { query, scope: "all" }, data).map((entry) => {
          const income = entry.kind === "income";
          const classification = groupEntryClassificationId(entry);
          return {
            id: entry.id,
            name: entry.merchant,
            emoji: income ? "💰" : (categories.get(entry.categoryId ?? "")?.emoji ?? "🏷️"),
            category: income
              ? (sources.get(classification ?? "") ?? t("unassignedIncome"))
              : groupCategoryLabel(data.categories, classification) || t("uncategorized"),
            date: entry.occurredOn,
            amountCents: entry.amountCents,
          };
        }),
    };
  }, [data, t]);
  const source: QuickSearchSource = {
    pages,
    categories: found.categories,
    findRecords: found.findRecords,
    onPage,
    onCategory: (id) =>
      onFilter(withGroupCategoryIds({ scope: "all" }, categoryFamilyIds(found.categories, id))),
    onRecord: (id) => {
      const entry = found.entries.find((row) => row.id === id);
      if (entry) onRecord(entry);
    },
    onAllRecords: (query) => onFilter({ scope: "all", query }),
  };
  return <QuickSearch source={source} onClose={onClose} />;
}
