"use client";
import { useTranslations } from "next-intl";
import { useCallback, useState, type ComponentProps } from "react";
import { TransactionPanel } from "@/components/shared/TransactionPanel";
import { useOpenRecord, useRecordSteps } from "@/hooks/useRecordPanel";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { recordName } from "@/lib/record-name";
import { EntryForm } from "./EntryForm";
import { GroupRecordDetail } from "./GroupRecordDetail";

/** A group's record beside the desktop list: its details first, as in the dialog, and
 * the form in the same place once Edit is pressed. Stepping stays in that mode. */
export function GroupRecordPanel({
  data,
  entries,
  ids,
  openId,
  onOpen,
  run,
  busy,
  onRefund,
  onDelete,
}: {
  data: GroupSnapshot;
  entries: GroupEntry[];
  ids: string[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  run: ComponentProps<typeof EntryForm>["run"];
  busy: boolean;
  onRefund: (entry: GroupEntry) => void;
  onDelete: (entry: GroupEntry) => void;
}) {
  const t = useTranslations("groups");
  const addFlow = useTranslations("addFlow");
  const [mode, setMode] = useState<"view" | "edit">("view");
  const { record, setDirty, leaving, discard, keep } = useOpenRecord({
    openId,
    find: (id) => entries.find((entry) => entry.id === id),
    onOpen,
  });
  const steps = useRecordSteps(ids, record?.id ?? null);
  const close = useCallback(() => onOpen(null), [onOpen]);
  if (!record) return null;
  const editing = mode === "edit" && !data.group.archivedAt;
  return (
    <TransactionPanel
      title={
        editing ? addFlow("editTransactionModal") : recordName(record.merchant || t(record.kind))
      }
      groupName={data.group.name}
      recordId={record.id}
      {...steps}
      onOpen={onOpen}
      onClose={close}
      // A save under way settles the draft itself, then moves on.
      leaving={leaving && !busy}
      onDiscard={discard}
      onKeep={keep}
    >
      {editing ? (
        // GroupApp's background refresh waits while this is on the page: a newer version
        // must not slip under the draft.
        <div data-record-editing className="contents">
          <EntryForm
            key={`${record.id}:${record.version}`}
            data={data}
            existing={record}
            refund={null}
            run={run}
            busy={busy}
            onRefund={onRefund}
            onDirtyChange={setDirty}
            onDone={() => {
              discard();
              setMode("view");
            }}
          />
        </div>
      ) : (
        <GroupRecordDetail
          entry={record}
          data={data}
          onEdit={() => setMode("edit")}
          onRefund={() => onRefund(record)}
          onDelete={() => onDelete(record)}
        />
      )}
    </TransactionPanel>
  );
}
