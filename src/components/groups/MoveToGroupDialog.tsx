"use client";

import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { appendAmountKey } from "@/lib/amount-entry";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import {
  TransactionDialog,
  TransactionField,
  transactionInputClass,
} from "@/components/shared/TransactionEntryForm";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useGroupCategoryLookup } from "@/hooks/useCategoryLookup";
import { useFormatters } from "@/i18n/useFormatters";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { DEFAULT_GROUP_EMOJI, joinGroupName, splitGroupName } from "@/lib/groups/group-name";
import { moveGroupCategory } from "@/lib/groups/move-category";
import type { GroupOperation } from "@/lib/groups/validation";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import type { Transaction } from "@/lib/types";
import { GroupApiError, readGroup } from "@/state/groups";
import { useStore } from "@/state/store";
import { EntryForm, type DraftFields } from "./EntryForm";
import { buttonClass } from "./ui";

/** Turns one Personal purchase into a group expense: the ordinary group form,
 *  already filled in. Mounted once by the shell for phone and desktop alike. */
export function MoveToGroupDialog() {
  const txn = useStore((s) => s.groupMoveTxn);
  return txn && <MoveDialog key={txn.id} txn={txn} />;
}

function MoveDialog({ txn }: { txn: Transaction }) {
  const t = useTranslations("moveToGroup");
  const groups = useTranslations("groups");
  const fmt = useFormatters();
  const router = useRouter();
  const { showToast } = useToast();
  const { list, set, move, saveGroup } = useStore(
    useShallow((s) => ({
      list: s.groupList,
      set: s.set,
      move: s.moveToGroup,
      saveGroup: s.saveGroup,
    })),
  );
  const options = list.filter((group) => !group.archivedAt);
  // With several groups nothing is preselected: a wrong guess would share a
  // private purchase with the wrong people.
  const [groupId, setGroupId] = useState(options.length === 1 ? options[0].id : "");
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<{ id: string; data?: GroupSnapshot }>();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<DraftFields>({
    kind: "expense",
    cents: Math.abs(txn.amountCents),
    merchant: txn.merchant,
    // The private note stays out of the form the group will see.
    note: "",
    date: occurredAtInputValue(txn.occurredAt),
  });

  useEffect(() => {
    if (!groupId) return;
    const controller = new AbortController();
    readGroup(groupId, controller.signal).then(
      (data) => !controller.signal.aborted && setRead({ id: groupId, data }),
      () => !controller.signal.aborted && setRead({ id: groupId }),
    );
    return () => controller.abort();
  }, [groupId, attempt]);

  const current = read?.id === groupId ? read : undefined;
  const name = splitGroupName(options.find((group) => group.id === groupId)?.name ?? "").label;
  const close = () => set({ groupMoveTxn: null });

  const run = async (operation: GroupOperation) => {
    if (busy || !current?.data) return null;
    setBusy(true);
    try {
      if (operation.type !== "entry") {
        // A category added from the form's menu. Only the record itself is the move.
        const added = await saveGroup(operation, current.data.group);
        setRead({ id: groupId, data: await readGroup(groupId) });
        return added;
      }
      const result = await move(txn.id, operation, current.data.group);
      showToast(
        { title: t("done", { name }), detail: `${draft.merchant} · ${fmt.money(draft.cents)}` },
        "success",
        {
          label: t("view"),
          onClick: () => router.push(`/groups/${groupId}/transactions`),
        },
      );
      return result;
    } catch (error) {
      // Someone else changed the group: read it again so the next try can save.
      if (error instanceof GroupApiError && error.status === 409) setAttempt((n) => n + 1);
      throw error;
    } finally {
      setBusy(false);
    }
  };

  const picker = (
    <TransactionField label={t("group")} required>
      <Select
        aria-label={t("group")}
        value={groupId}
        disabled={busy}
        onChange={(event) => setGroupId(event.target.value)}
        className={transactionInputClass}
      >
        {!groupId && <option value="">{t("chooseGroup")}</option>}
        {options.map((group) => {
          // Emoji in the text, not `data-icon`: some appearances redraw icons as
          // line symbols, and a group's own emoji is how people recognise it.
          const { emoji, label } = splitGroupName(group.name);
          return (
            <option key={group.id} value={group.id}>
              {joinGroupName(emoji ?? DEFAULT_GROUP_EMOJI, label)}
            </option>
          );
        })}
      </Select>
    </TransactionField>
  );

  return (
    <TransactionDialog
      title={t("title")}
      steady
      groupName={name || undefined}
      onClose={() => {
        if (!busy) close();
      }}
    >
      {current?.data ? (
        <MoveForm
          key={groupId}
          txn={txn}
          data={current.data}
          picker={picker}
          name={name}
          busy={busy}
          run={run}
          onDone={close}
          draft={draft}
          onChange={(patch) => setDraft((previous) => ({ ...previous, ...patch }))}
        />
      ) : (
        <div className="grid gap-4">
          {picker}
          {current ? (
            <div className="grid justify-items-start gap-2">
              <p role="alert" className="text-body text-danger">
                {t("loadFailed")}
              </p>
              <button
                type="button"
                className={`action-button ${buttonClass}`}
                onClick={() => {
                  setRead(undefined);
                  setAttempt((n) => n + 1);
                }}
              >
                {groups("reload")}
              </button>
            </div>
          ) : (
            groupId && <LoadingRegion />
          )}
        </div>
      )}
    </TransactionDialog>
  );
}

/** Separate from the picker so its starting values are worked out once per group. */
function MoveForm({
  txn,
  data,
  picker,
  name,
  draft,
  onChange,
  ...form
}: Pick<ComponentProps<typeof EntryForm>, "data" | "busy" | "run" | "onDone"> & {
  txn: Transaction;
  picker: ReactNode;
  name: string;
  draft: DraftFields;
  onChange: (patch: Partial<DraftFields>) => void;
}) {
  const t = useTranslations("moveToGroup");
  const fmt = useFormatters();
  const known = useGroupCategoryLookup(data)(txn.merchant)?.categoryId;
  const total = fmt.money(Math.abs(txn.amountCents));
  return (
    <EntryForm
      {...form}
      data={data}
      existing={null}
      refund={null}
      draft={{
        ...draft,
        onChange,
        onAmountKey: (key) => onChange({ cents: appendAmountKey(draft.cents, key) }),
      }}
      move={{
        id: txn.id,
        picker,
        submitLabel: t("submit", { name }),
        groupCategoryId: moveGroupCategory(
          data.categories,
          txn.categoryId ? txn.categoryName : undefined,
          known,
        ),
        personalCategoryId: txn.categoryId,
        outcome: (shareCents) =>
          shareCents > 0
            ? t("replaced", { total, share: fmt.money(shareCents) })
            : t(txn.note?.trim() ? "leavesWithNote" : "leaves", { total }),
        confirm: {
          title: t("confirmTitle", { name }),
          warning: t("confirmWarning"),
          action: t("confirm"),
          cancel: t("cancel"),
        },
      }}
    />
  );
}
