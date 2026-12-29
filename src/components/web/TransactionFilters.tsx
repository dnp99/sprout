"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { ReimbursementInfo } from "@/components/shared/ReimbursementInfo";
import type { FilterConfig } from "@/components/shared/TransactionFilterEditor";
import type { TransactionScope } from "@/lib/transactions/scoped-filter";
import { TransactionFilterControl } from "@/components/shared/TransactionFilterControl";
import type { DesktopTransactionToolbar } from "@/components/shared/SearchDialog";
import { SavedViews } from "./SavedViews";
import { SavedViewList, SaveViewFields } from "./SavedViewFields";
import { useSavedViews } from "./useSavedViews";
import { useOriginOptions } from "./useOriginOptions";
import { useDesktop } from "@/hooks/useDesktop";
import { mobileViewFilters, readMobileView } from "@/lib/views/mobile";
import type { SavedView } from "@/lib/views/types";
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
  desktopToolbar,
}: {
  mobile?: boolean;
  desktopToolbar?: DesktopTransactionToolbar;
  sort?: TxnSort;
  onSort?: (sort: TxnSort) => void;
  incomeSourceFilter?: string;
  onIncomeSourceChange?: (value: string) => void;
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
      origin: s.txnOrigin,
      period: s.txnBusinessPeriod,
      month: s.viewMonthKey,
      transactions: s.transactions,
      query: s.txnQuery,
      categoryIds: s.txnCategoryIds,
      category: s.txnCategory,
      min: s.txnAmountMin,
      max: s.txnAmountMax,
      from: s.webDateFrom,
      to: s.webDateTo,
      allDates: s.mobileTxnAllDates,
      mobileScope: s.mobileTxnScope,
      selectedMonth: s.webTxnSelectedMonth,
      primary: s.webTxnType,
      // Desktop's primary chips (e.g. Refunds) also act as a quick type; phone has none.
      quick: s.txnQuickType !== "all" ? s.txnQuickType : mobile ? "all" : s.webTxnType,
      sortKey: s.webSortKey,
      sortDir: s.webSortDir,
      set: s.set,
    })),
  );
  // The desktop sidebar already asks for the banks.
  const desktop = useDesktop();
  const origins = useOriginOptions(s.origin, mobile && !desktop);
  const collection = useSavedViews();
  const [recalled, setRecalled] = useState<{ id: string; signature: string } | null>(null);
  const month = resolveViewMonth(s.month, s.transactions);
  const meta = TXN_SORTS.find((o) => o.value === sort) ?? TXN_SORTS[0];
  // The phone panel owns the type. Desktop's toolbar does, and its rail (not this
  // panel) offers income sources, so the panel there always lists categories.
  const income = mobile && s.mobileScope === "income";
  const applied: FilterDraft = {
    ...emptyFilterDraft,
    kind: mobile ? s.mobileScope : "all",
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
    origin: s.origin,
    period: s.period,
    source: income ? incomeSourceFilter : "all",
  };
  // Relative saved month filters follow the month selector. Its next manual
  // change ends the active view just as a direct filter edit does.
  const signature = (draft: FilterDraft, query: string) =>
    JSON.stringify([mobileViewFilters(draft, query), month]);
  const stillApplied = recalled?.signature === signature(applied, s.query);
  const active = stillApplied
    ? collection.views.find((view) => view.id === recalled.id)
    : undefined;
  if (recalled && !stillApplied) setRecalled(null);

  const apply = (draft: FilterDraft, options?: { query: string }) => {
    const [key, dir] = draft.sort.split(":");
    s.set({
      txnBusinessId: draft.business,
      txnOrigin: draft.origin,
      txnBusinessPeriod: draft.period === "all" ? "all" : "month",
      txnCategory: draft.categories.length === 1 ? draft.categories[0] : "all",
      webDateFrom: draft.from,
      webDateTo: draft.to,
      // One filter set for both layouts, so resizing never drops or revives filters.
      txnAmountMin: draft.min.trim().replace(",", "."),
      txnAmountMax: draft.max.trim().replace(",", "."),
      txnCategoryIds: draft.categories,
      txnQuickType: (draft.quick || "all") as TxnFilter,
      ...(mobile
        ? {
            ...(options && { txnQuery: options.query }),
            mobileTxnScope: draft.kind,
            searchDateFrom: draft.from,
            searchDateTo: draft.to,
            mobileTxnAllDates: draft.scope === "all",
          }
        : {
            webTxnSelectedMonth: draft.from || draft.to ? s.selectedMonth : draft.scope === "month",
            webTxnType: s.primary === "expense" || s.primary === "income" ? s.primary : "all",
            webSortKey: key as SortKey,
            webSortDir: dir as SortDir,
          }),
    });
    if (mobile) onSort?.(TXN_SORTS.find((o) => o.key === key && o.dir === dir)?.value ?? "newest");
    onIncomeSourceChange?.(draft.source);
  };
  const recall = (view: SavedView, onClose: () => void) => {
    const { draft, query } = readMobileView(view.filters, applied.sort);
    apply(draft, { query });
    setRecalled({ id: view.id, signature: signature(draft, query) });
    onClose();
  };
  const sortKeys = mobile ? ["date", "amount"] : ["date", "amount", "merchant", "category"];
  const configFor = (kind: TransactionScope): FilterConfig => {
    const income = kind === "income";
    return {
      forKind: mobile ? configFor : undefined,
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
      origins,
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
    };
  };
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
        compact={mobile}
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
                    filters={() => mobileViewFilters(draft, s.query)}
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
                        apply({ ...emptyFilterDraft, scope: "month" }, { query: "" });
                      },
                    }
                  : undefined,
              }
            : undefined
        }
        query={s.query}
        shortcut={!mobile}
        onQueryChange={(value) => s.set({ txnQuery: value })}
        config={configFor(applied.kind)}
      />
      {!mobile && !desktopToolbar && (
        <div className="mt-2">
          <SavedViews collection={collection} />
        </div>
      )}
      {mobile && s.quick === "reimbursement" && <ReimbursementInfo className="mt-2" />}
    </div>
  );
}

/** Existing result pipelines consume the same strict localized cents parser. */
export function amountBoundToCents(value: string): number | null {
  return filterAmount(value);
}
