"use client";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { TransactionFilterRail } from "@/components/web/TransactionFilterRail";
import { TransactionSummary } from "@/components/web/TransactionSummary";
import { groupCategoryLabel, orderGroupCategories } from "@/lib/groups/category-tree";
import { groupDayRow } from "@/lib/groups/day-row";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import {
  groupCategoryIds,
  groupEntryClassificationId,
  withGroupCategoryIds,
  type GroupLedgerFilters,
} from "@/lib/groups/search";

/** Group categories, or income sources, for the shared list beside desktop Transactions. */
export function GroupCategoryRail({
  data,
  filters,
  rows,
  onChange,
  onClose,
}: {
  data: GroupSnapshot;
  filters: GroupLedgerFilters;
  /** Matches before the category filter, so counts don't shrink to the chosen one. */
  rows: GroupEntry[];
  onChange: (filters: GroupLedgerFilters) => void;
  onClose: () => void;
}) {
  const t = useTranslations("txns");
  const income = filters.kind === "income";
  const selected = groupCategoryIds(filters);
  const counts = new Map<string, number>();
  for (const entry of rows) {
    const id = groupEntryClassificationId(entry) ?? (income ? "uncategorized" : null);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const inUse = (id: string) => counts.has(id) || selected.includes(id);
  return (
    <TransactionFilterRail
      title={t(income ? "incomeSourcesLabel" : "categoriesLabel")}
      description={t(income ? "chooseIncomeSource" : "chooseCategory")}
      allLabel={t(income ? "allIncomeSources" : "allCategories")}
      items={
        income
          ? [
              ...(data.incomeSources ?? []).map((row) => ({ id: row.id, label: row.name })),
              { id: "uncategorized", label: t("unassignedIncome") },
            ].map((row) => ({ ...row, icon: <EntitySymbol emoji="💰" size={16} /> }))
          : orderGroupCategories(data.categories)
              .filter(
                (row) =>
                  !row.archived ||
                  inUse(row.id) ||
                  data.categories.some((child) => child.parentId === row.id && inUse(child.id)),
              )
              .map((row) => ({
                id: row.id,
                label: row.name,
                accessibleLabel: groupCategoryLabel(data.categories, row.id),
                parentId: row.parentId,
                icon: <EntitySymbol emoji={row.emoji} color={row.color} size={16} />,
              }))
      }
      selectedIds={selected}
      onSelectionChange={(ids) => onChange(withGroupCategoryIds(filters, ids))}
      activeId={filters.category ?? "all"}
      totalCount={rows.length}
      counts={counts}
      onSelect={(category) =>
        onChange({ ...filters, category: category === "all" ? undefined : category })
      }
      onClose={onClose}
      closeLabel={t(income ? "collapseIncomeSources" : "collapseCategories")}
    />
  );
}

/** Which dates a group's totals cover, for the summary and the bar that replaces it. */
export function groupDateScope(filters: GroupLedgerFilters, selectedDate?: string) {
  if (selectedDate || filters.dateFrom || filters.dateTo) return "range";
  return filters.scope === "all" ? "all" : "month";
}

/** The shared summary, over every matching record rather than the page shown. */
export function GroupTransactionSummary({
  data,
  filters,
  rows,
  categoryRows,
  selectedDate,
  month,
  monthlyCount,
  onChange,
  onClose,
}: {
  data: GroupSnapshot;
  filters: GroupLedgerFilters;
  rows: GroupEntry[];
  /** The same entries whatever category is chosen. */
  categoryRows: GroupEntry[];
  selectedDate?: string;
  month: string;
  monthlyCount: number;
  onChange: (filters: GroupLedgerFilters) => void;
  onClose: () => void;
}) {
  const byId = new Map(categoryRows.map((entry) => [entry.id, entry]));
  const selected = groupCategoryIds(filters);
  return (
    <TransactionSummary
      rows={rows.map(groupDayRow)}
      categoryRows={categoryRows.map(groupDayRow)}
      categoryOf={(id) => byId.get(id)?.categoryId ?? null}
      describe={(id) => {
        const category = data.categories.find((row) => row.id === id);
        return (
          category && {
            label: groupCategoryLabel(data.categories, id),
            icon: <EntitySymbol emoji={category.emoji} color={category.color} size={16} />,
          }
        );
      }}
      selectedIds={selected}
      onSelect={(id) => onChange(withGroupCategoryIds(filters, selected.includes(id) ? [] : [id]))}
      dateScope={groupDateScope(filters, selectedDate)}
      month={month}
      monthlyCount={monthlyCount}
      onClose={onClose}
    />
  );
}
