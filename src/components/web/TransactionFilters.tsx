"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { ReimbursementInfo } from "@/components/shared/ReimbursementInfo";
import { TransactionFilterControl } from "@/components/shared/TransactionFilterControl";
import type { DesktopTransactionToolbar } from "@/components/shared/SearchDialog";
import { SavedViews } from "./SavedViews";
import { SavedViewList, SaveViewFields } from "./SavedViewFields";
import { useSavedViews } from "./useSavedViews";
import { mobileViewFilters, readMobileView } from "@/lib/views/mobile";
import type { SavedView } from "@/lib/views/types";
import type { TransactionScope } from "@/lib/transactions/scoped-filter";
import { resolveViewMonth } from "@/lib/trends";
import { categoryLabel } from "@/lib/categories/labels";
import { useFormatters } from "@/i18n/useFormatters";
import { NO_BUSINESS } from "@/lib/businesses/activity";
import { emptyFilterDraft, filterAmount, type FilterDraft } from "@/lib/transactions/filter-draft";
import {
  TXN_SORTS,
  UNASSIGNED_INCOME_SOURCE,
  type TxnSort,
  type SortKey,
  type SortDir,
} from "@/lib/search";
import type { TxnFilter } from "@/lib/types";

/** Personal adapters keep the existing responsive store fields and saved views;
 * shared controls never write Group state or commit while the draft is edited. */
export function TransactionFilters({
  mobile = false,
  sort,
  onSort,
  incomeSourceFilter = "all",
  onIncomeSourceChange,
  income = false,
  desktopToolbar,
}: {
  mobile?: boolean;
  desktopToolbar?: DesktopTransactionToolbar;
  sort?: TxnSort;
  onSort?: (sort: TxnSort) => void;
  incomeSourceFilter?: string;
  onIncomeSourceChange?: (value: string) => void;
  income?: boolean;
}) {
  const t = useTranslations("txns"),
    b = useTranslations("businessActivity");
  const fmt = useFormatters();
  const s = useStore(
    useShallow((s) => ({
      categories: s.categories,
      businesses: s.businesses,
      incomeSources: s.incomeSources,
      business: s.txnBusinessId,
      period: s.txnBusinessPeriod,
      month: s.viewMonthKey,
      transactions: s.transactions,
      query: mobile ? s.searchQuery : s.webTxnQuery,
      categoryIds: mobile ? s.searchCategoryIds : s.webTxnCategoryIds,
      category: s.txnCategory,
      min: mobile ? s.searchAmountMin : s.webAmountMin,
      max: mobile ? s.searchAmountMax : s.webAmountMax,
      from: s.webDateFrom,
      to: s.webDateTo,
      allDates: s.mobileTxnAllDates,
      mobileScope: s.mobileTxnScope,
      selectedMonth: s.webTxnSelectedMonth,
      primary: s.webTxnType,
      quick: mobile ? s.searchType : s.webTxnQuickType !== "all" ? s.webTxnQuickType : s.webTxnType,
      sortKey: s.webSortKey,
      sortDir: s.webSortDir,
      set: s.set,
    })),
  );
  const collection = useSavedViews();
  const [recalled, setRecalled] = useState<{ id: string; signature: string } | null>(null);
  const month = resolveViewMonth(s.month, s.transactions);
  const meta = TXN_SORTS.find((o) => o.value === sort) ?? TXN_SORTS[0];
  const applied: FilterDraft = {
    ...emptyFilterDraft,
    categories: income
      ? []
      : s.categoryIds.length
        ? s.categoryIds
        : s.category === "all"
          ? []
          : [s.category],
    min: fmt.locale === "fr-CA" ? s.min.replace(".", ",") : s.min,
    max: fmt.locale === "fr-CA" ? s.max.replace(".", ",") : s.max,
    from: s.from,
    to: s.to,
    quick: ["reimbursement", "uncategorized", "excluded"].includes(s.quick) ? s.quick : "",
    sort: mobile ? `${meta.key}:${meta.dir}` : `${s.sortKey}:${s.sortDir}`,
    scope: (mobile ? !s.allDates : s.selectedMonth) ? "month" : "all",
    business: s.business,
    period: s.period,
    source: income ? incomeSourceFilter : "all",
  };
  // Relative saved month filters follow the month selector. Its next manual
  // change ends the active view just as a direct filter edit does.
  const signature = (draft: FilterDraft, query: string, scope: TransactionScope) =>
    JSON.stringify([mobileViewFilters(draft, query, scope), month]);
  const stillApplied = recalled?.signature === signature(applied, s.query, s.mobileScope);
  const active = stillApplied
    ? collection.views.find((view) => view.id === recalled.id)
    : undefined;
  if (recalled && !stillApplied) setRecalled(null);

  const apply = (draft: FilterDraft, options?: { query: string; scope: TransactionScope }) => {
    const [key, dir] = draft.sort.split(":");
    s.set({
      txnBusinessId: draft.business,
      txnBusinessPeriod: draft.period === "all" ? "all" : "month",
      txnCategory: draft.categories.length === 1 ? draft.categories[0] : "all",
      webDateFrom: draft.from,
      webDateTo: draft.to,
      ...(mobile
        ? {
            ...(options && { searchQuery: options.query, mobileTxnScope: options.scope }),
            searchAmountMin: draft.min.trim().replace(",", "."),
            searchAmountMax: draft.max.trim().replace(",", "."),
            searchCategoryIds: draft.categories,
            searchCategoryId: draft.categories.length === 1 ? draft.categories[0] : "all",
            searchType: (draft.quick || "all") as TxnFilter,
            searchDateFrom: draft.from,
            searchDateTo: draft.to,
            mobileTxnAllDates: draft.scope === "all",
          }
        : {
            webAmountMin: draft.min.replace(",", "."),
            webTxnSelectedMonth: draft.from || draft.to ? s.selectedMonth : draft.scope === "month",
            webAmountMax: draft.max.replace(",", "."),
            webTxnCategoryIds: draft.categories,
            webTxnType: s.primary === "expense" || s.primary === "income" ? s.primary : "all",
            webTxnQuickType: (draft.quick || "all") as TxnFilter,
            webSortKey: key as SortKey,
            webSortDir: dir as SortDir,
          }),
    });
    if (mobile) onSort?.(TXN_SORTS.find((o) => o.key === key && o.dir === dir)?.value ?? "newest");
    onIncomeSourceChange?.(draft.source);
  };
  const recall = (view: SavedView, onClose: () => void) => {
    const { draft, query, scope } = readMobileView(view.filters, applied.sort);
    apply(draft, { query, scope });
    setRecalled({ id: view.id, signature: signature(draft, query, scope) });
    onClose();
  };
  const sortKeys = mobile ? ["date", "amount"] : ["date", "amount", "merchant", "category"];
  return (
    <div className={desktopToolbar ? "min-w-0 shrink-0" : "min-w-0 flex-1"}>
      <TransactionFilterControl
        desktopToolbar={
          desktopToolbar && {
            ...desktopToolbar,
            tools: (
              <>
                <SavedViews collection={collection} />
                {desktopToolbar.tools}
              </>
            ),
          }
        }
        applied={applied}
        onApply={apply}
        savedViews={
          mobile
            ? {
                onOpen: () => void collection.load(),
                list: (onClose) => (
                  <SavedViewList
                    collection={collection}
                    onRecall={(view) => recall(view, onClose)}
                    mobile
                  />
                ),
                save: (draft, valid) => (
                  <SaveViewFields
                    collection={collection}
                    filters={() => mobileViewFilters(draft, s.query, s.mobileScope)}
                    valid={valid}
                    mobile
                  />
                ),
                active: active
                  ? {
                      id: active.id,
                      label: active.name,
                      onClear: () => {
                        setRecalled(null);
                        apply({ ...emptyFilterDraft, scope: "month" }, { query: "", scope: "all" });
                      },
                    }
                  : undefined,
              }
            : undefined
        }
        query={s.query}
        shortcut={!mobile}
        onQueryChange={(value) => s.set(mobile ? { searchQuery: value } : { webTxnQuery: value })}
        config={{
          multipleCategories: true,
          defaultMonth: mobile || s.selectedMonth,
          month,
          categories: income
            ? []
            : s.categories.map((c) => ({
                value: c.id,
                label: categoryLabel(s.categories, c),
                name: c.name,
                parentId: c.parentId,
                emoji: c.emoji,
                color: c.color,
              })),
          sorts: sortKeys.flatMap((key) =>
            (["desc", "asc"] as const).map((dir) => ({
              value: `${key}:${dir}`,
              label:
                key === "date"
                  ? t(dir === "desc" ? "newest" : "oldest")
                  : key === "amount"
                    ? t(dir === "desc" ? "highest" : "lowest")
                    : `${t(key === "merchant" ? "colMerchant" : "colCategory")} · ${t(dir === "asc" ? "ascending" : "descending")}`,
            })),
          ),
          quick: [
            { value: "reimbursement", label: t("chipRefunds") },
            { value: "uncategorized", label: t("chipUncategorized") },
            { value: "excluded", label: t("chipExcluded") },
          ],
          businesses: [
            { value: "all", label: b("allBusinesses") },
            { value: NO_BUSINESS, label: b("noBusiness") },
            ...s.businesses.map((o) => ({ value: o.id, label: o.name })),
          ],
          sources: income
            ? [
                { value: "all", label: t("allIncomeSources") },
                { value: UNASSIGNED_INCOME_SOURCE, label: t("unassignedIncome") },
                ...s.incomeSources.map((o) => ({ value: o.id, label: o.name })),
              ]
            : undefined,
        }}
      />
      {!mobile && !desktopToolbar && (
        <div className="mt-2">
          <SavedViews collection={collection} />
        </div>
      )}
      {mobile && s.quick === "reimbursement" && <ReimbursementInfo compact className="mt-2" />}
    </div>
  );
}

/** Existing result pipelines consume the same strict localized cents parser. */
export function amountBoundToCents(value: string): number | null {
  return filterAmount(value);
}
