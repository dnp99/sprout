"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { splitGroupName } from "@/lib/groups/group-name";
import type { GroupMember } from "@/lib/groups/dto";
import { GroupMembersDialog } from "./GroupMembersDialog";
import { MemberInitial } from "./MemberInitial";

/** Circles beyond this become "+N", so a large group never crowds the header. */
const MAX_INITIALS = 3;

/**
 * Says a page is shared by showing who shares it. Former members are left out:
 * they no longer see the group. The line keeps its height while members load.
 */
export function GroupMembersLine({
  members,
  name,
  canOpen = false,
}: {
  members?: GroupMember[];
  /** Omitted on phones, where the switcher beside the title names the group. */
  name?: string;
  /** Pressing the line lists the members. Not inside a link, such as a group card. */
  canOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("groups");
  const active = (members ?? []).filter((member) => member.status === "active");
  // One circle over the limit takes the same room as "+1", so show the person.
  const shown = active.slice(0, active.length > MAX_INITIALS + 1 ? MAX_INITIALS : undefined);
  const rest = active.length - shown.length;
  const names = active.map((member) => member.name).join(", ");
  const label = name && splitGroupName(name).label;
  const line = (
    <>
      {active.length > 0 && (
        <span aria-hidden="true" className="flex flex-none">
          {shown.map((member) => (
            <MemberInitial key={member.id} name={member.name} />
          ))}
          {rest > 0 && <span className="group-member-initial">+{rest}</span>}
        </span>
      )}
      {label && <span className="ledger-name min-w-0 truncate leading-normal">{label}</span>}
      {active.length > 0 && (
        <span className="flex-none whitespace-nowrap font-medium">
          {label && <span aria-hidden="true">· </span>}
          <span className="group-member-count">{t("memberCount", { count: active.length })}</span>
          <span className="sr-only">: {names}</span>
        </span>
      )}
    </>
  );
  if (!canOpen || active.length === 0)
    return (
      <p className="group-members-line" title={names || undefined}>
        {line}
      </p>
    );
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        title={names}
        onClick={() => setOpen(true)}
        className="group-members-line"
      >
        {line}
      </button>
      {open && <GroupMembersDialog members={active} onClose={() => setOpen(false)} />}
    </>
  );
}
