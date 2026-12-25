"use client";
import { useTranslations } from "next-intl";
import { splitGroupName } from "@/lib/groups/group-name";
import type { GroupMember } from "@/lib/groups/dto";

/** Circles beyond this become "+N", so a large group never crowds the header. */
const MAX_INITIALS = 3;

/**
 * Says a page is shared by showing who shares it. Former members are left out:
 * they no longer see the group. The line keeps its height while members load.
 */
export function GroupMembersLine({
  members,
  name,
}: {
  members?: GroupMember[];
  /** Omitted on phones, where the switcher beside the title names the group. */
  name?: string;
}) {
  const t = useTranslations("groups");
  const active = (members ?? []).filter((member) => member.status === "active");
  // One circle over the limit takes the same room as "+1", so show the person.
  const shown = active.slice(0, active.length > MAX_INITIALS + 1 ? MAX_INITIALS : undefined);
  const rest = active.length - shown.length;
  const names = active.map((member) => member.name).join(", ");
  const label = name && splitGroupName(name).label;
  return (
    <p className="group-members-line" title={names || undefined}>
      {active.length > 0 && (
        <span aria-hidden="true" className="flex flex-none">
          {shown.map((member) => (
            <span key={member.id} className="group-member-initial">
              {[...member.name.trim()][0]?.toUpperCase()}
            </span>
          ))}
          {rest > 0 && <span className="group-member-initial">+{rest}</span>}
        </span>
      )}
      {label && <span className="ledger-name min-w-0 truncate leading-normal">{label}</span>}
      {active.length > 0 && (
        <span className="flex-none whitespace-nowrap font-medium">
          {label && <span aria-hidden="true">· </span>}
          {t("memberCount", { count: active.length })}
          <span className="sr-only">: {names}</span>
        </span>
      )}
    </p>
  );
}
