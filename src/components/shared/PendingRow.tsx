"use client";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRowNote } from "@/components/shared/row-account";
import { RecordSummary } from "@/components/shared/RecordSummary";
import {
  RowArrow,
  transactionGrid,
  TRANSACTION_ROW_HEIGHT,
} from "@/components/web/DesktopTransactionRow";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankPendingItem } from "@/lib/bank-sync/dto";

/** A purchase the bank has not posted, under Upcoming. It looks like the records
 *  around it but does nothing: there is no record yet to open, edit or select. */
export function PendingRow({
  item,
  desktop,
  selecting = false,
}: {
  item: BankPendingItem;
  desktop?: boolean;
  /** Desktop: leave room for the checkbox the other rows have. */
  selecting?: boolean;
}) {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  const account = useRowNote(item.accountId);
  const noon = `${item.occurredOn}T12:00:00Z`;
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
            <Clock size={17} strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold">{item.merchant}</span>
            <span className="block truncate text-[11px] text-muted">
              {[fmt.txnSearchDate(noon), account].filter(Boolean).join(" · ")}
            </span>
          </span>
        </span>
        <span className="truncate pr-2 text-[13px] text-muted">{t("pending")}</span>
        <span className="flex items-center justify-end whitespace-nowrap text-[13.5px] font-semibold tabular-nums text-muted">
          {amount}
          <RowArrow hidden />
        </span>
      </div>
    );
  return (
    <div className="record-row cozy-transaction-row flex items-center gap-3 rounded-pill bg-card px-[15px] py-1.5">
      <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2">
        <span className="transaction-row-icon shrink-0 text-muted">
          <Clock size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-ink">{item.merchant}</div>
          <RecordSummary category={t("pending")} note={account} date={fmt.txnDate(noon)} />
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
