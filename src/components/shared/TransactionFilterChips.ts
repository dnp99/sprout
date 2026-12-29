import type { FilterDraft } from "@/lib/transactions/filter-draft";
import { emptyFilterDraft, withDraftKind } from "@/lib/transactions/filter-draft";
import { groupCategoryChips, withoutCategoryChip } from "@/lib/transactions/filter-category-chips";
import type { FilterConfig } from "./TransactionFilterEditor";

/** One removable applied filter. Category chips carry an icon instead of a
 * "Category:" prefix, so `description` keeps the full meaning for screen readers. */
export interface ActiveFilterChip {
  id: string;
  label: string;
  description?: string;
  icon?: { emoji: string; color?: string };
  onClear: () => void;
}

/** Derive chips and the badge from applied values, never from unsaved edits. */
export function transactionFilterChips(
  applied: FilterDraft,
  config: FilterConfig,
  labels: {
    kinds: { expense: string; income: string };
    category: string;
    /** Wraps a collapsed parent's name, e.g. "{label} (all subcategories)". */
    categoryWithChildren: (label: string) => string;
    payer: string;
    min: string;
    max: string;
    date: string;
    formatDate: (date: string) => string;
    allDates?: string;
    sort: string;
    business: string;
    source: string;
    origin?: string;
  },
  onApply: (next: FilterDraft) => void,
) {
  const chips: ActiveFilterChip[] = [];
  const add = (id: string, label: string, patch: Partial<FilterDraft>) =>
    chips.push({ id, label, onClear: () => onApply({ ...applied, ...patch }) });
  // Only where the panel owns the type; desktop's type chips are always in view.
  if (config.forKind && applied.kind !== "all")
    chips.push({
      id: "kind",
      label: labels.kinds[applied.kind],
      onClear: () => onApply(withDraftKind(applied, "all")),
    });
  const groups = groupCategoryChips(
    applied.categories,
    config.categories.map((o) => ({
      id: o.value,
      name: o.name ?? o.label,
      path: o.label,
      parentId: o.parentId,
    })),
  );
  for (const group of groups) {
    const option = config.categories.find((o) => o.value === group.id);
    const name = group.whole ? labels.categoryWithChildren(group.label) : group.label;
    chips.push({
      id: `category:${group.id}`,
      label: group.label,
      description: `${labels.category} ${name}`,
      icon: { emoji: option?.emoji ?? "", color: option?.color },
      onClear: () =>
        onApply({ ...applied, categories: withoutCategoryChip(applied.categories, group) }),
    });
  }
  if (applied.payer)
    add(
      "payer",
      `${labels.payer}: ${config.payers?.find((o) => o.value === applied.payer)?.label ?? applied.payer}`,
      { payer: "" },
    );
  if (applied.min) add("min", `${labels.min}: ${applied.min}`, { min: "" });
  if (applied.max) add("max", `${labels.max}: ${applied.max}`, { max: "" });
  if (applied.from || applied.to) {
    const from = applied.from && labels.formatDate(applied.from);
    const to = applied.to && labels.formatDate(applied.to);
    const range = from && to && from !== to ? `${from} – ${to}` : from || to;
    add("dates", `${labels.date}: ${range}`, {
      from: "",
      to: "",
      scope: config.defaultMonth ? "month" : applied.scope,
    });
  }
  if (!applied.from && !applied.to && config.defaultMonth && applied.scope === "all")
    add("scope", labels.allDates ?? labels.date, { scope: "month" });
  if (applied.sort !== emptyFilterDraft.sort)
    add(
      "sort",
      `${labels.sort}: ${config.sorts.find((o) => o.value === applied.sort)?.label ?? applied.sort}`,
      { sort: emptyFilterDraft.sort },
    );
  if (applied.quick)
    add("quick", config.quick.find((o) => o.value === applied.quick)?.label ?? applied.quick, {
      quick: "",
    });
  if (applied.business !== "all")
    add(
      "business",
      `${labels.business}: ${config.businesses?.find((o) => o.value === applied.business)?.label ?? applied.business}`,
      { business: "all", period: "month" },
    );
  if (applied.source !== "all")
    add(
      "source",
      `${labels.source}: ${config.sources?.find((o) => o.value === applied.source)?.label ?? applied.source}`,
      { source: "all" },
    );
  if (applied.origin !== emptyFilterDraft.origin)
    add(
      "origin",
      [labels.origin, config.origins?.find((o) => o.value === applied.origin)?.label]
        .filter(Boolean)
        .join(": "),
      { origin: emptyFilterDraft.origin },
    );
  return chips;
}
