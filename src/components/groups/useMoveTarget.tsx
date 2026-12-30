"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { TransactionField, transactionInputClass } from "@/components/shared/TransactionEntryForm";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { Select } from "@/components/ui/Select";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { DEFAULT_GROUP_EMOJI, joinGroupName, splitGroupName } from "@/lib/groups/group-name";
import type { GroupOperation } from "@/lib/groups/validation";
import { GroupApiError, readGroup, type GroupSaveResult } from "@/state/groups";
import { useStore } from "@/state/store";
import { buttonClass } from "./ui";

/** Choosing the group that Personal purchases move to, and reading its current
 *  records and rules. Shared by the single and the bulk move. */
export function useMoveTarget() {
  const t = useTranslations("moveToGroup");
  const groups = useTranslations("groups");
  const list = useStore((s) => s.groupList);
  const saveGroup = useStore((s) => s.saveGroup);
  const options = list.filter((group) => !group.archivedAt);
  // With several groups nothing is preselected: a wrong guess would share a
  // private purchase with the wrong people.
  const [groupId, setGroupId] = useState(options.length === 1 ? options[0].id : "");
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<{ id: string; data?: GroupSnapshot }>();
  const [busy, setBusy] = useState(false);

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

  /** Saves with `move`, except a category added from the form's menu: only the
   *  records themselves are the move. */
  const run = async (
    operation: GroupOperation,
    move: (data: GroupSnapshot) => Promise<GroupSaveResult>,
  ) => {
    if (busy || !current?.data) return null;
    setBusy(true);
    try {
      if (operation.type === "category") {
        const added = await saveGroup(operation, current.data.group);
        setRead({ id: groupId, data: await readGroup(groupId) });
        return added;
      }
      return await move(current.data);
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
          // The emoji is part of a group's name, so it stays in the text.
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
  /** Stands in for the form until the chosen group has been read. */
  const waiting = (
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
  );
  return { groupId, name, data: current?.data, busy, run, picker, waiting };
}
