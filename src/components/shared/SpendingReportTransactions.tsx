"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { useFormatters } from "@/i18n/useFormatters";
import type { Transaction } from "@/lib/types";
import { transactionLabel } from "@/lib/transactions/label";
import { recordName } from "@/lib/record-name";

/** Show the contributing ledger rows in place so the report and Transactions
 * each keep their own date and filter selections. */
export function SpendingReportTransactions({
  title,
  range,
  total,
  rows,
  onClose,
  groupLedger = false,
  children,
}: {
  title: string;
  range: string;
  total: string;
  rows: Transaction[];
  onClose: () => void;
  groupLedger?: boolean;
  /** Context for the total, between it and its records. */
  children?: ReactNode;
}) {
  const fmt = useFormatters();
  const group = useTranslations("groups");
  const txns = useTranslations("txns");
  const add = useTranslations("addFlow");
  return (
    <Modal title={title} subtitle={range} onClose={onClose} width={520}>
      <p className="mb-2 text-2xl font-bold tabular-nums text-ink">{total}</p>
      {children}
      {rows.length ? (
        <ul className="divide-y divide-edge">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0 break-words">
                <p className="text-body font-medium text-ink">
                  {recordName(row.merchant || row.categoryName)}
                </p>
                <p className="text-meta text-muted">
                  {fmt.txnSearchDate(`${row.occurredAt.slice(0, 10)}T12:00:00Z`)}
                  {" · "}
                  {row.kind === "reimbursement" && groupLedger
                    ? group("refund")
                    : add(
                        row.kind === "reimbursement"
                          ? "reimbursement"
                          : row.isIncome
                            ? "income"
                            : "expense",
                      )}
                  {` · ${transactionLabel(row, txns("unassignedIncome"))}`}
                </p>
                {row.note && <p className="whitespace-pre-wrap text-meta text-muted">{row.note}</p>}
              </div>
              <span
                className={`shrink-0 text-body font-semibold tabular-nums ${row.amountCents > 0 ? "text-green" : "text-ink"}`}
              >
                {fmt.money(row.amountCents, { signed: true })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-muted">{txns("noMatchTitle")}</p>
      )}
    </Modal>
  );
}
