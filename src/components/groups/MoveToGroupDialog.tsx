"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { appendAmountKey } from "@/lib/amount-entry";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { TransactionDialog } from "@/components/shared/TransactionEntryForm";
import { useToast } from "@/components/ui/Toast";
import { useGroupCategoryLookup } from "@/hooks/useCategoryLookup";
import { useFormatters } from "@/i18n/useFormatters";
import { moveGroupCategory } from "@/lib/groups/move-category";
import type { GroupOperation } from "@/lib/groups/validation";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { EntryForm, type DraftFields } from "./EntryForm";
import { useMoveTarget } from "./useMoveTarget";

/** Turns one Personal purchase into a group expense: the ordinary group form,
 *  already filled in. Mounted once by the shell for phone and desktop alike. */
export function MoveToGroupDialog() {
  const txn = useStore((s) => s.groupMoveTxn);
  return txn && <MoveDialog key={txn.id} txn={txn} />;
}

function MoveDialog({ txn }: { txn: Transaction }) {
  const t = useTranslations("moveToGroup");
  const fmt = useFormatters();
  const router = useRouter();
  const { showToast } = useToast();
  const set = useStore((s) => s.set);
  const move = useStore((s) => s.moveToGroup);
  const { groupId, name, data, busy, run, picker, waiting } = useMoveTarget();
  const [draft, setDraft] = useState<DraftFields>({
    kind: "expense",
    cents: Math.abs(txn.amountCents),
    merchant: txn.merchant,
    // The private note stays out of the form the group will see.
    note: "",
    date: occurredAtInputValue(txn.occurredAt),
  });

  const close = () => set({ groupMoveTxn: null });

  const save = (operation: GroupOperation) =>
    run(operation, async ({ group }) => {
      const result = await move([txn.id], operation, group);
      showToast(
        { title: t("done", { name }), detail: `${draft.merchant} · ${fmt.money(draft.cents)}` },
        "success",
        {
          label: t("view"),
          onClick: () => router.push(`/groups/${groupId}/transactions`),
        },
      );
      return result;
    });

  return (
    <TransactionDialog
      title={t("title")}
      steady
      groupName={name || undefined}
      onClose={() => {
        if (!busy) close();
      }}
    >
      {data ? (
        <MoveForm
          key={groupId}
          txn={txn}
          data={data}
          picker={picker}
          name={name}
          busy={busy}
          run={save}
          onDone={close}
          draft={draft}
          onChange={(patch) => setDraft((previous) => ({ ...previous, ...patch }))}
        />
      ) : (
        waiting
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
