"use client";

import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { RowNote, TxnSymbol } from "@/components/ui/GroupShareMarks";

import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { BudgetCategoryRow } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import type { Category, Transaction } from "@/lib/types";
import { recordName } from "@/lib/record-name";

interface CategoryDetailPanelProps {
  category: Category;
  /** The same figures as the Budget row that was pressed. */
  row: BudgetCategoryRow;
  /** Only what was filed on this parent itself. */
  own?: boolean;
  /** The month that both the figures and the list cover. */
  monthLabel: string;
  transactions: Transaction[];
  onBack: () => void;
  onEdit: () => void;
  onOpenTransaction: (id: string) => void;
  className?: string;
}

/** Shared Budget drill-down so web and mobile expose the same category summary,
 * transaction list, and edit affordances while each parent owns navigation. */
export function CategoryDetailPanel({
  category,
  row,
  own = false,
  monthLabel,
  transactions,
  onBack,
  onEdit,
  onOpenTransaction,
  className = "",
}: CategoryDetailPanelProps) {
  const fmt = useFormatters();
  const t = useTranslations("budget");
  const txns = useTranslations("txns");
  // As on the Budget page, a meter needs a budget that this spending counts against.
  const metered = row.status === "over" || row.status === "near" || row.status === "ok";
  const plan =
    row.coveredBy && !metered
      ? t("coveredBy", { name: row.coveredBy })
      : row.budgetCents > 0
        ? `of ${formatMoney(row.budgetCents)}`
        : t("noBudget");

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1 lg:gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to budget"
            className="-ml-2.5 flex h-11 w-11 flex-none items-center justify-center rounded-lg text-muted transition active:bg-track lg:ml-0 lg:w-auto lg:gap-1 lg:px-2 lg:text-[12px] lg:font-semibold lg:hover:bg-track"
          >
            <ChevronLeft size={24} strokeWidth={2} />
            <span className="hidden lg:inline">Back to budget</span>
          </button>
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded-[9px] bg-track text-[15px] leading-none lg:h-9 lg:w-9 lg:text-[18px]">
            <EntitySymbol emoji={category.emoji} />
          </span>
          <span className="truncate text-[18px] font-bold tracking-[-.02em] text-ink lg:text-[22px]">
            {own ? t("generalAmount", { name: category.name }) : category.name}
          </span>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="flex min-h-11 flex-none items-center rounded-[8px] border border-edge px-3 text-[11.5px] font-semibold text-ink transition active:bg-track lg:min-h-0 lg:px-3.5 lg:py-2 lg:text-[12px] lg:hover:border-primary lg:hover:text-primary"
        >
          Edit
        </button>
      </div>

      <div className="mt-3.5 lg:mt-5 lg:grid lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)] lg:items-start lg:gap-4">
        <div className="rounded-[10px] bg-primary p-4 lg:rounded-[14px] lg:p-5">
          <p className="text-[12px] font-medium text-onprimary opacity-[.85]">{monthLabel}</p>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[30px] font-bold tracking-[-.02em] tabular-nums text-onprimary lg:text-[36px]">
              {formatMoney(row.spentCents)}
            </span>
            <span className="min-w-0 text-right text-[12px] font-medium text-onprimary opacity-[.85]">
              {plan}
            </span>
          </div>
          {metered && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-onprimary/25">
              <div
                className="h-full rounded-full bg-onprimary"
                style={{ width: `${row.progressPercent}%` }}
              />
            </div>
          )}
        </div>

        <section className="mt-4 lg:mt-0 lg:rounded-[14px] lg:border lg:border-edge lg:p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[13.5px] font-semibold text-ink lg:text-[15px]">Transactions</h2>
            <span className="text-[11px] font-medium text-muted">
              {transactions.length} {transactions.length === 1 ? "transaction" : "transactions"}
            </span>
          </div>
          <div className="mt-2.5 overflow-hidden rounded-[10px] border border-edge">
            {transactions.length === 0 ? (
              <div className="px-4 py-8 text-center text-[12px] font-medium text-muted">
                {txns("emptyMonth", { month: monthLabel })}
              </div>
            ) : (
              transactions.map((txn, index) => (
                <button
                  key={txn.id}
                  type="button"
                  onClick={() => onOpenTransaction(txn.id)}
                  className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-track ${
                    index > 0 ? "border-t border-edge" : ""
                  }`}
                >
                  <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[9px] bg-track text-[15px] leading-none">
                    <TxnSymbol txn={txn}>
                      <EntitySymbol emoji={txn.emoji} />
                    </TxnSymbol>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12.5px] font-semibold text-ink">
                      {recordName(txn.merchant)}
                    </div>
                    <RowNote
                      txn={txn}
                      note={fmt.txnDate(txn.occurredAt)}
                      className="text-[10.5px] font-medium text-muted"
                    />
                  </div>
                  <span
                    className={`text-[12.5px] font-semibold tabular-nums ${
                      txn.isIncome ? "text-green" : "text-ink"
                    }`}
                  >
                    {formatMoney(txn.amountCents, { signed: true })}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
