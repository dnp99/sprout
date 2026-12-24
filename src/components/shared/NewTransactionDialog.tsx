"use client";

import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { groupFetch } from "@/state/groups";
import { groupToday } from "@/lib/groups/navigation";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { localCalendarDate } from "@/lib/calendar";
import { transactionRequiredIssues } from "@/lib/transactions/requirements";
import { useFormatters } from "@/i18n/useFormatters";
import { ContextSwitch } from "@/components/groups/ContextSwitch";
import { EntryForm } from "@/components/groups/EntryForm";
import { useGroupMutation } from "@/components/groups/ui";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { useDesktop } from "@/hooks/useDesktop";
import { AddForm } from "./AddForm";
import { ReceiptScanContext } from "./ReceiptScan";
import { useReceiptScan, type ReceiptEntry } from "@/hooks/useReceiptScan";
import { TransactionDialog, TransactionEntryForm } from "./TransactionEntryForm";
import { useTransactionToast } from "./useTransactionToast";

type Destination = { id: string; name: string };
type Read = { destination: Destination; data?: GroupSnapshot };

function readDestination(id: string, signal?: AbortSignal) {
  return groupFetch<GroupSnapshot>(
    `/api/groups/${id}?month=${groupToday().slice(0, 7)}`,
    undefined,
    signal,
  );
}

/** Changing the target replaces ledger-specific controls without navigating the
 * workspace or changing which ledger owns its existing data. */
export function NewTransactionDialog({
  mobile = false,
  originGroup,
  onGroupClose,
  refreshGroup,
  originBusy = false,
}: {
  mobile?: boolean;
  originGroup?: GroupSnapshot;
  onGroupClose?: () => void;
  refreshGroup?: () => Promise<void>;
  originBusy?: boolean;
}) {
  const t = useTranslations("addFlow");
  const groups = useTranslations("groups");
  const fmt = useFormatters();
  const toast = useTransactionToast();
  const state = useStore(
    useShallow((s) => ({
      merchant: s.addMerchant,
      amountCents: s.addAmountCents,
      date: s.addOccurredAt,
      note: s.addNote,
      mode: s.addMode,
      categoryId: s.addCategoryId,
      busy: s.addSubmitting,
      error: s.addSaveError,
      returnTo: s.addReturnTo,
      commit: s.commitAdd,
      reset: s.resetAdd,
      set: s.set,
      goMobile: s.goMobile,
      pressKey: s.pressKey,
    })),
  );
  const [destination, setDestination] = useState<Destination | null>(
    () => originGroup?.group ?? null,
  );
  const [read, setRead] = useState<Read | null>(null);
  const [addingSource, setAddingSource] = useState(false);
  const [modeChanged, setModeChanged] = useState(false);
  const sameGroup = Boolean(destination && destination.id === originGroup?.group.id);
  const loaded = sameGroup
    ? originGroup
    : destination && read?.destination === destination
      ? read.data
      : undefined;
  const failed = destination && !sameGroup && read?.destination === destination && !read.data;

  useEffect(() => {
    if (!destination || sameGroup) return;
    const controller = new AbortController();
    void readDestination(destination.id, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setRead({ destination, data });
      },
      () => {
        if (!controller.signal.aborted) setRead({ destination });
      },
    );
    return () => controller.abort();
  }, [destination, sameGroup]);

  const mutation = useGroupMutation(async () => {
    if (sameGroup) {
      await refreshGroup?.();
    } else if (destination) {
      // A write can commit even if the follow-up read fails. Do not report the
      // write as failed or retry it just because its snapshot is unavailable.
      const data = await readDestination(destination.id).catch(() => undefined);
      setRead({ destination, data });
    }
  });

  const busy = originBusy || state.busy || mutation.busy || addingSource;
  const close = () => {
    state.reset();
    if (originGroup) onGroupClose?.();
    else if (mobile) state.goMobile(state.returnTo);
    else state.set({ webAddOpen: false });
  };
  const switchTo = (id: string | null, name?: string) => {
    const incompatibleMode = id !== null && state.mode === "reimbursement";
    state.set({
      addOccurredAt: state.date || localCalendarDate(),
      addCategoryId: "",
      addIncomeSourceId: "",
      addBusinessId: "",
      addRecurring: false,
      addSaveError: null,
      ...(incompatibleMode && { addMode: "expense" }),
    });
    setModeChanged(incompatibleMode);
    setDestination(id ? { id, name: name ?? groups("title") } : null);
  };
  const savePersonal = async () => {
    const saved = await state.commit({ preserveNavigation: Boolean(originGroup) });
    if (!saved) return;
    toast.added(saved);
    if (originGroup) close();
  };
  // Receipts are purchases: a scan always lands as an expense in either ledger.
  // Both forms read these shared draft fields, so one setter fills Personal and
  // Group alike; an unreadable date keeps whatever date the form already had.
  const fillFromReceipt = ({ merchant, amountCents, date }: ReceiptEntry) => {
    setModeChanged(false);
    state.set({
      addMode: "expense",
      addMerchant: merchant,
      addAmountCents: amountCents,
      ...(date && { addOccurredAt: date }),
      addSaveError: null,
    });
  };
  // Phone-only: desktop already has receipt import under Import & export.
  const desktop = useDesktop();
  const receipt = useReceiptScan(fillFromReceipt);
  // Save waits for the scan so a half-filled draft can't be saved; closing the
  // sheet stays allowed and aborts the request on unmount.
  const scanning = receipt.status === "scanning";
  const noteTooLong = state.note.length > 280;
  // Spell out the action and running total on Save.
  const saveLabelKey =
    state.mode === "income"
      ? "saveIncomeAmount"
      : state.mode === "reimbursement"
        ? "saveReimbursementAmount"
        : "saveExpenseAmount";
  const personalSubmitLabel =
    state.amountCents > 0 ? t(saveLabelKey, { amount: fmt.money(state.amountCents) }) : undefined;
  const personalIncomplete =
    !state.merchant.trim() ||
    transactionRequiredIssues({
      amountCents: state.amountCents,
      categoryId: state.categoryId,
      income: state.mode === "income",
    }).length > 0;

  return (
    <ReceiptScanContext.Provider value={desktop ? null : receipt}>
      <TransactionDialog
        groupName={destination?.name}
        onClose={() => {
          if (!busy) close();
        }}
        ledgerSwitcher={
          <ContextSwitch
            disabled={busy}
            selection={{ id: destination?.id ?? null, name: destination?.name, onSelect: switchTo }}
          />
        }
      >
        {destination ? (
          loaded ? (
            <EntryForm
              key={destination.id}
              data={loaded}
              existing={null}
              refund={null}
              busy={busy || scanning}
              run={(operation) => mutation.run(operation, loaded.group)}
              onDone={close}
              draft={{
                cents: state.amountCents,
                merchant: state.merchant,
                date: state.date || localCalendarDate(),
                note: state.note,
                kind: state.mode === "income" ? "income" : "expense",
                onAmountKey: state.pressKey,
                onChange: ({ cents, merchant, date, note, kind }) => {
                  if (kind) setModeChanged(false);
                  state.set({
                    ...(cents !== undefined && { addAmountCents: cents }),
                    ...(merchant !== undefined && { addMerchant: merchant }),
                    ...(date !== undefined && { addOccurredAt: date }),
                    ...(note !== undefined && { addNote: note }),
                    ...(kind && { addMode: kind === "income" ? "income" : "expense" }),
                  });
                },
              }}
              destinationNotice={modeChanged ? t("groupExpenseAfterSwitch") : undefined}
            />
          ) : failed ? (
            <div className="grid justify-items-start gap-2">
              <p role="alert" className="text-body text-danger">
                {t("ledgerLoadFailed")}
              </p>
              <button
                type="button"
                className="min-h-11 rounded-[8px] border border-edge bg-track px-3 text-label"
                onClick={() => setDestination({ ...destination })}
              >
                {groups("reload")}
              </button>
            </div>
          ) : (
            <LoadingRegion />
          )
        ) : (
          <TransactionEntryForm
            key="personal"
            disabled={busy || scanning || noteTooLong}
            incomplete={personalIncomplete}
            busy={state.busy}
            error={noteTooLong ? t("personalNoteTooLong") : state.error}
            submitLabel={personalSubmitLabel}
            onSubmit={() => void savePersonal()}
          >
            <AddForm onSourceBusyChange={setAddingSource} />
          </TransactionEntryForm>
        )}
      </TransactionDialog>
    </ReceiptScanContext.Provider>
  );
}
