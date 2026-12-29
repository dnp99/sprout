"use client";
import { ChevronRight } from "lucide-react";
import { useRowNote } from "@/components/shared/row-account";
import { Checkbox } from "@/components/ui/Checkbox";
import { InlineCategoryPicker } from "@/components/shared/InlineCategoryPicker";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { TxnTags } from "@/components/ui/TxnTags";
import { GroupShareTag, TxnSymbol } from "@/components/ui/GroupShareMarks";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { useTranslations } from "next-intl";
import { recordName } from "@/lib/record-name";
/** Merchant, category, then amount with the arrow; a checkbox leads while selecting. */
export const transactionGrid = (selecting: boolean) =>
  `grid items-center ${
    selecting
      ? "grid-cols-[28px_minmax(140px,1.8fr)_minmax(130px,1.2fr)_124px] xl:grid-cols-[28px_minmax(160px,1.8fr)_minmax(140px,1.2fr)_124px]"
      : "grid-cols-[minmax(140px,1.8fr)_minmax(130px,1.2fr)_124px] xl:grid-cols-[minmax(160px,1.8fr)_minmax(140px,1.2fr)_124px]"
  }`;

// Virtualization: past this many rows, render only the visible window inside a
// scroll box (fixed row height) so a 5,000-row list stays smooth.
export const TRANSACTION_ROW_HEIGHT = 56;

/** Pressing a row opens the record, where everything that can be done to it lives. While
 * selecting, the whole row ticks it instead. */
export function DesktopTransactionRow({
  txn,
  stripeIndex = 0,
  isSelected,
  selectionMode,
  date,
  toggleOne,
}: {
  txn: Transaction;
  stripeIndex?: number;
  isSelected: boolean;
  selectionMode: boolean;
  /** Only where no day heading states it. */
  date?: string;
  /** Goes with `selectionMode`. */
  toggleOne?: (id: string) => void;
}) {
  const set = useStore((s) => s.set);
  const fmt = useFormatters();
  const t = useTranslations("txns");
  const accountAndNote = useRowNote(txn.bankAccount?.id, txn.note);
  const note = [date, accountAndNote].filter(Boolean).join(" · ");
  const openEdit = () => set({ webEditTxnId: txn.id });

  return (
    <div
      key={txn.id}
      data-selected={isSelected}
      data-stripe={stripeIndex % 2 === 0 ? "odd" : "even"}
      style={{ height: TRANSACTION_ROW_HEIGHT }}
      onPointerDownCapture={(event) => {
        // Native selects open on pointer down. Suppress that default while
        // bulk selection is active so every part of the row has one meaning.
        if (selectionMode) event.preventDefault();
      }}
      onClickCapture={(event) => {
        if (!selectionMode) return;
        event.preventDefault();
        event.stopPropagation();
        toggleOne?.(txn.id);
      }}
      className={`record-row txrow group ${transactionGrid(selectionMode)} cursor-pointer border-t border-edge px-3 transition ${
        isSelected ? "bg-track" : "hover:bg-track"
      }`}
    >
      {selectionMode && (
        <span className="flex h-full items-center">
          <Checkbox
            record
            checked={isSelected}
            onChange={() => toggleOne?.(txn.id)}
            label={`Select ${txn.merchant}`}
          />
        </span>
      )}
      <button
        type="button"
        onClick={openEdit}
        title={selectionMode ? t("clickToSelect") : t("clickToEdit")}
        className="flex h-full min-w-0 items-center gap-[11px] pr-2 text-left"
      >
        {/* Category icon tile, matching the mobile TransactionCard, the Overview
            agenda rows and the filter rail. Icon tiles render as bare tinted
            lucide marks (no filled background) per the shared design language. */}
        <span className="flex h-[30px] w-[30px] flex-none items-center justify-center text-[18px]">
          <TxnSymbol txn={txn}>
            <EntitySymbol emoji={txn.emoji} />
          </TxnSymbol>
        </span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[13.5px] font-semibold">{recordName(txn.merchant)}</span>
            <GroupShareTag txn={txn} />
          </span>
          {note && (
            <span className="block truncate text-[11px] font-normal text-muted" title={note}>
              {note}
            </span>
          )}
        </span>
        <TxnTags txn={txn} />
      </button>
      <div className="flex h-full min-w-0 items-center gap-2 pr-2 text-[13px]">
        <InlineCategoryPicker txn={txn} disabled={selectionMode} />
      </div>
      <button
        type="button"
        onClick={openEdit}
        title={selectionMode ? t("clickToSelect") : t("clickToEdit")}
        className={`flex h-full items-center justify-end whitespace-nowrap text-right text-[13.5px] font-semibold tabular-nums ${
          txn.isIncome ? "text-green" : ""
        }`}
      >
        {fmt.money(txn.amountCents, { signed: true })}
        <RowArrow />
      </button>
    </div>
  );
}

/** Says a row opens. The width is shared with rows that don't, so amounts line up. */
export function RowArrow({ hidden }: { hidden?: boolean }) {
  return (
    <span className="flex w-9 flex-none justify-center text-muted" aria-hidden="true">
      {!hidden && <ChevronRight size={16} strokeWidth={2} />}
    </span>
  );
}
