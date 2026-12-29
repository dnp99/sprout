"use client";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { EditTransactionForm } from "@/components/shared/EditTransactionForm";
import { TransactionPanel } from "@/components/shared/TransactionPanel";
import { useOpenRecord, useRecordSteps } from "@/hooks/useRecordPanel";
import { useStore } from "@/state/store";

/** Personal's record beside the desktop list, in place of the dialog. Saving leaves it
 * open, so a run of records can be put right without returning to the list. */
export function EditTransactionPanel({ ids }: { ids: string[] }) {
  const t = useTranslations("addFlow");
  const { transactions, openId, set } = useStore(
    useShallow((s) => ({ transactions: s.transactions, openId: s.webEditTxnId, set: s.set })),
  );
  const open = useCallback((id: string | null) => set({ webEditTxnId: id }), [set]);
  const close = useCallback(() => open(null), [open]);
  const { record, setDirty, leaving, discard, keep } = useOpenRecord({
    openId,
    find: (id) => transactions.find((row) => row.id === id),
    onOpen: open,
  });
  const [busy, setBusy] = useState(false);
  const steps = useRecordSteps(ids, record?.id ?? null);
  // Another page would otherwise show the same record again, in its dialog.
  useEffect(() => close, [close]);
  if (!record) return null;
  return (
    <TransactionPanel
      title={t("editTransactionModal")}
      recordId={record.id}
      {...steps}
      onOpen={open}
      onClose={close}
      // A save under way settles the draft itself, then moves on.
      leaving={leaving && !busy}
      onDiscard={discard}
      onKeep={keep}
    >
      <EditTransactionForm
        // Starts again from what was saved, or from a category changed in the list.
        key={JSON.stringify(record)}
        txn={record}
        onBusyChange={setBusy}
        onDirtyChange={setDirty}
        onSaved={discard}
        onDone={() => {
          discard();
          close();
        }}
      />
    </TransactionPanel>
  );
}
