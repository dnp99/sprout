"use client";

import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { OwnerOnlyNote } from "./OwnerOnlyNote";
import type { GroupConfirm } from "./useGroupConfirmation";
import { useMemberBalance } from "./useMemberBalance";
import { Panel, buttonClass, dangerClass } from "./ui";

/** Archiving and leaving, each saying what happens to the group and its records. */
export function GroupLeavePanel({
  data,
  act,
  busy,
  confirm,
  onLeave,
}: {
  data: GroupSnapshot;
  act: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
  confirm: GroupConfirm;
  onLeave: () => void;
}) {
  const t = useTranslations("groups");
  const settings = useTranslations("groupSettings");
  const navigation = useTranslations("settingsNavigation");
  const balanceText = useMemberBalance(data);
  const { group, members } = data;
  const isOwner = group.role === "owner";
  const archived = !!group.archivedAt;
  const successor = members.find((m) => m.id === data.nextOwnerId);
  const leave = async () => {
    const consequence = !isOwner
      ? ""
      : successor
        ? settings("leaveOwner", { name: successor.name })
        : settings("leaveLast");
    const ok = await confirm(
      [settings("leaveMessage", { balance: balanceText({ id: group.memberId }) }), consequence]
        .filter(Boolean)
        .join(" "),
      { title: settings("leaveTitle", { name: group.name }), confirmLabel: t("leave") },
    );
    if (ok && (await act({ type: "leave" }))) onLeave();
  };
  return (
    <Panel>
      <h2 className="font-bold">{navigation("managementPanel")}</h2>
      <p className="mt-2 text-body text-muted">{t("groupManagementHint")}</p>
      <OwnerOnlyNote data={data} action="archive" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {isOwner && (
          <button
            type="button"
            disabled={busy}
            className={`action-button ${buttonClass}`}
            onClick={async () => {
              if (archived || (await confirm(t("archiveConfirm"), { confirmLabel: t("archive") })))
                void act({ type: "settings", name: group.name, archived: !archived });
            }}
          >
            {t(archived ? "reopen" : "archive")}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className={`action-button ${dangerClass}`}
          onClick={() => void leave()}
        >
          {t("leave")}
        </button>
      </div>
    </Panel>
  );
}
