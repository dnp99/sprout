"use client";

import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { useFormatters } from "@/i18n/useFormatters";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";

type Summary = Pick<Transaction, "merchant" | "amountCents">;

/** Feedback for one Personal transaction. Each message names the record, so the
 * person can tell at a glance that the right one was added, saved or deleted. */
export function useTransactionToast() {
  const t = useTranslations("txns");
  const fmt = useFormatters();
  const { showToast } = useToast();
  const deleteTransaction = useStore((s) => s.deleteTransaction);
  const detail = (txn: Summary) => `${txn.merchant} · ${fmt.money(txn.amountCents)}`;

  const deleted = (txn: Summary) =>
    showToast({ title: t("transactionDeleted"), detail: detail(txn) });
  const undoAdd = async (txn: Transaction) => {
    try {
      await deleteTransaction(txn.id);
    } catch {
      showToast(t("undoAddFailed"), "error");
      return;
    }
    deleted(txn);
  };
  return {
    added: (txn: Transaction) => {
      const title =
        txn.kind === "income"
          ? t("incomeAdded")
          : txn.kind === "reimbursement"
            ? t("reimbursementAdded")
            : t("expenseAdded");
      showToast({ title, detail: detail(txn) }, "success", {
        label: t("undo"),
        onClick: () => void undoAdd(txn),
      });
    },
    saved: (txn: Summary) => showToast({ title: t("transactionSaved"), detail: detail(txn) }),
    deleted,
  };
}
