"use client";

import { useState } from "react";
import { EditTransactionForm } from "@/components/shared/EditTransactionForm";
import { TransactionDialog } from "@/components/shared/TransactionEntryShell";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";

/** Desktop edit for the transaction referenced by `webEditTxnId`. It uses the
 * same dialog and fields as Group and mobile Personal, so Save stays pinned. */
export function EditTransactionModal() {
  const t = useTranslations("addFlow");
  const [busy, setBusy] = useState(false);
  const { transactions, webEditTxnId, set } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      webEditTxnId: s.webEditTxnId,
      set: s.set,
    })),
  );
  const txn = transactions.find((row) => row.id === webEditTxnId);
  if (!txn) return null;

  const close = () => set({ webEditTxnId: null });

  return (
    <TransactionDialog
      title={t("editTransactionModal")}
      onClose={() => {
        // Ignore close while a save or delete is in flight.
        if (!busy) close();
      }}
    >
      <EditTransactionForm key={txn.id} txn={txn} onDone={close} onBusyChange={setBusy} />
    </TransactionDialog>
  );
}
