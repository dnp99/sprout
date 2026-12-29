"use client";
import type { ReactNode } from "react";
import { useRowNote } from "@/components/shared/row-account";
import { RecordSummary } from "@/components/shared/RecordSummary";
import {
  RowArrow,
  transactionGrid,
  TRANSACTION_ROW_HEIGHT,
} from "@/components/web/DesktopTransactionRow";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankPendingItem } from "@/lib/bank-sync/dto";

/** A bank purchase that is not a Personal record. It looks like the records around it
 *  but does nothing: there is nothing in Personal to open, edit or select. */
export function BankItemRow({
  item,
  icon,
  label,
  date,
  desktop,
  selecting = false,
}: {
  item: BankPendingItem;
  icon: ReactNode;
  /** Where other rows have their category. */
  label: string;
  /** Only where no day heading states it. */
  date?: string;
  desktop?: boolean;
  /** Desktop: leave room for the checkbox the other rows have. */
  selecting?: boolean;
}) {
  const fmt = useFormatters();
  const account = useRowNote(item.accountId);
  const amount = fmt.money(item.amountCents, { signed: true });
  if (desktop)
    return (
      <div
        style={{ height: TRANSACTION_ROW_HEIGHT }}
        className={`record-row txrow ${transactionGrid(selecting)} border-t border-edge px-3`}
      >
        {selecting && <span />}
        <span className="flex min-w-0 items-center gap-[11px] pr-2">
          <span className="flex h-[30px] w-[30px] flex-none items-center justify-center text-muted">
            {icon}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold">{item.merchant}</span>
            <span className="block truncate text-[11px] text-muted">
              {[date, account].filter(Boolean).join(" · ")}
            </span>
          </span>
        </span>
        <span className="truncate pr-2 text-[13px] text-muted">{label}</span>
        <span className="flex items-center justify-end whitespace-nowrap text-[13.5px] font-semibold tabular-nums text-muted">
          {amount}
          <RowArrow hidden />
        </span>
      </div>
    );
  return (
    <div className="record-row cozy-transaction-row flex items-center gap-3 rounded-pill bg-card px-[15px] py-1.5">
      <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2">
        <span className="transaction-row-icon shrink-0 text-muted">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-ink">{item.merchant}</div>
          <RecordSummary category={label} note={account} date={date} />
        </div>
        <span className="transaction-row-amount text-sm font-semibold tabular-nums text-muted">
          {amount}
        </span>
      </div>
      {/* Where other rows have their menu, so amounts line up. */}
      <span className="w-11 flex-none" />
    </div>
  );
}
