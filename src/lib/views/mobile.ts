import { TXN_SORTS } from "@/lib/search";
import { emptyFilterDraft, type FilterDraft } from "@/lib/transactions/filter-draft";
import type { TransactionScope } from "@/lib/transactions/scoped-filter";
import type { ViewFilters } from "./types";

/** Save the sheet draft using the same wire fields as the desktop toolbar. */
export function mobileViewFilters(draft: FilterDraft, query: string): ViewFilters {
  const scope = draft.kind;
  const [sortKey, sortDir] = draft.sort.split(":");
  return {
    transactionScope: scope,
    businessId: draft.business,
    businessPeriod: draft.period,
    type: scope,
    quickType: draft.quick || "all",
    categoryIds: scope === "income" ? [] : draft.categories,
    incomeSourceId: scope === "income" ? draft.source : undefined,
    origin: draft.origin,
    query,
    dateFrom: draft.from,
    dateTo: draft.to,
    dateScope: draft.scope,
    amountMin: draft.min.trim().replace(",", "."),
    amountMax: draft.max.trim().replace(",", "."),
    sortKey,
    sortDir,
  };
}

/** Older views may use a single category or encode the primary kind in type. */
export function readMobileView(filters: ViewFilters, currentSort: string) {
  const primary = filters.transactionScope ?? filters.type;
  const scope: TransactionScope = primary === "expense" || primary === "income" ? primary : "all";
  const quick = filters.quickType ?? filters.type ?? "";
  const sort = TXN_SORTS.find(
    (item) => item.key === filters.sortKey && item.dir === filters.sortDir,
  );
  const draft: FilterDraft = {
    ...emptyFilterDraft,
    kind: scope,
    categories:
      scope === "income"
        ? []
        : (filters.categoryIds ??
          (filters.categoryId && filters.categoryId !== "all" ? [filters.categoryId] : [])),
    source: scope === "income" ? (filters.incomeSourceId ?? "all") : "all",
    origin: filters.origin ?? "all",
    business: filters.businessId ?? "all",
    period: filters.businessPeriod === "month" ? "month" : "all",
    quick: ["reimbursement", "uncategorized", "excluded"].includes(quick) ? quick : "",
    min: filters.amountMin ?? "",
    max: filters.amountMax ?? "",
    from: filters.dateFrom ?? "",
    to: filters.dateTo ?? "",
    scope: filters.dateScope === "all" ? "all" : "month",
    sort: sort ? `${sort.key}:${sort.dir}` : currentSort,
  };
  return { draft, query: filters.query ?? "" };
}
