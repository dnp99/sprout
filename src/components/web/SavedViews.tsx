"use client";
import { Pill } from "@/components/ui/Pill";
import { Bookmark, X } from "lucide-react";
import { ToolLabel } from "@/components/shared/ToolLabel";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { SortDir, SortKey } from "@/lib/search";
import type { ViewFilters } from "@/lib/views/types";
import type { TxnFilter } from "@/lib/types";
import { useStore } from "@/state/store";
import { SavedViewList, SaveViewFields } from "./SavedViewFields";
import type { useSavedViews } from "./useSavedViews";
import { Popover } from "@/components/ui/Popover";

/** Saved-views control for the Transactions toolbar (plan 017 B2): save the
 *  current filter set as a named view and recall / rename / delete it. Views are
 *  server-persisted so they sync across devices. */
export function SavedViews({ collection }: { collection: ReturnType<typeof useSavedViews> }) {
  const t = useTranslations("txns");
  const store = useStore(
    useShallow((s) => ({
      txnBusinessId: s.txnBusinessId,
      txnOrigin: s.txnOrigin,
      txnBusinessPeriod: s.txnBusinessPeriod,
      webTxnType: s.webTxnType,
      txnQuickType: s.txnQuickType,
      txnCategory: s.txnCategory,
      txnCategoryIds: s.txnCategoryIds,
      txnQuery: s.txnQuery,
      webDateFrom: s.webDateFrom,
      webTxnSelectedMonth: s.webTxnSelectedMonth,
      webDateTo: s.webDateTo,
      txnAmountMin: s.txnAmountMin,
      txnAmountMax: s.txnAmountMax,
      webSortKey: s.webSortKey,
      webSortDir: s.webSortDir,
      set: s.set,
    })),
  );

  const [open, setOpen] = useState(false);
  const currentFilters = (): ViewFilters => ({
    businessId: store.txnBusinessId,
    origin: store.txnOrigin,
    businessPeriod: store.txnBusinessPeriod,
    quickType: store.txnQuickType,
    type: store.webTxnType,
    categoryId: store.txnCategory,
    categoryIds: store.txnCategoryIds,
    query: store.txnQuery,
    dateFrom: store.webDateFrom,
    dateTo: store.webDateTo,
    dateScope: store.webTxnSelectedMonth ? "month" : "all",
    amountMin: store.txnAmountMin,
    amountMax: store.txnAmountMax,
    sortKey: store.webSortKey,
    sortDir: store.webSortDir,
  });

  function recall(f: ViewFilters) {
    store.set({
      txnBusinessId: f.businessId ?? "all",
      txnOrigin: f.origin ?? "all",
      txnBusinessPeriod: f.businessPeriod === "month" ? "month" : "all",
      webTxnType: f.type === "expense" || f.type === "income" ? f.type : "all",
      webTxnSelectedMonth: f.dateScope === "month",
      txnQuickType: (f.quickType ??
        (["reimbursement", "uncategorized", "excluded"].includes(f.type ?? "")
          ? f.type
          : "all")) as TxnFilter,
      txnCategory: f.categoryId ?? "all",
      txnCategoryIds:
        f.categoryIds ?? (f.categoryId && f.categoryId !== "all" ? [f.categoryId] : []),
      txnQuery: f.query ?? "",
      webDateFrom: f.dateFrom ?? "",
      webDateTo: f.dateTo ?? "",
      txnAmountMin: f.amountMin ?? "",
      txnAmountMax: f.amountMax ?? "",
      webSortKey: (f.sortKey as SortKey) ?? "date",
      webSortDir: (f.sortDir as SortDir) ?? "desc",
    });
    setOpen(false);
  }

  return (
    <Popover open={open} onClose={() => setOpen(false)} className="relative inline-flex max-w-full">
      <Pill
        icon={<Bookmark size={13} strokeWidth={2} />}
        aria-expanded={open}
        onClick={() => {
          if (!open) void collection.load();
          setOpen(!open);
        }}
      >
        <ToolLabel collapse="wide">{t("saved")}</ToolLabel>
      </Pill>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[280px] max-w-[calc(100vw-32px)] rounded-[14px] border border-edge bg-card p-3.5 shadow-lg">
          <SaveViewFields collection={collection} filters={currentFilters} />
          <SavedViewList collection={collection} onRecall={(view) => recall(view.filters)} />

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-2 flex w-full items-center justify-center gap-1 text-[11.5px] font-medium text-subtle transition hover:text-muted"
          >
            <X size={12} strokeWidth={2} />
            {t("close")}
          </button>
        </div>
      )}
    </Popover>
  );
}
