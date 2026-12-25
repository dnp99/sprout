"use client";

import { AccountHeader } from "@/components/shared/AccountHeader";
import { useTranslations } from "next-intl";
import { showSettingsSection } from "@/components/settings/SettingsWorkspace";
import { ContextSwitch } from "./ContextSwitch";
import { GroupMembersLine } from "./GroupMembersLine";
import type { GroupMember } from "@/lib/groups/dto";

/** Mobile names the selected group in the compact ledger switcher. */
export function GroupAccountHeader({
  id,
  name,
  members,
  disabled,
  beforeNavigate,
  onNavigate,
  section = "overview",
}: {
  /** Absent in the group directory, where there are no group settings to open. */
  id?: string;
  name?: string;
  members?: GroupMember[];
  disabled: boolean;
  beforeNavigate: () => boolean | Promise<boolean>;
  onNavigate?: (target: string) => void;
  section?: string;
}) {
  const t = useTranslations("nav");
  const g = useTranslations("groups");
  const title = !id
    ? g("title")
    : section === "settlements"
      ? g("settlements")
      : t(section === "bills" ? "billsShort" : section);
  const openSettings = (panel: string | null) => {
    if (section === "settings") showSettingsSection(panel);
    else onNavigate?.(`/groups/${id}/settings${panel ? `#settings-${panel}` : ""}`);
  };
  return (
    <AccountHeader
      space={
        id
          ? {
              kind: "group",
              name: name || g("title"),
              disabled,
              onOpen: () => openSettings(null),
              onMembers: () => openSettings("members"),
            }
          : undefined
      }
      identityTitle={title}
      identityDetail={id ? <GroupMembersLine members={members} /> : undefined}
      transactionContext={
        <ContextSwitch group groupName={name} disabled={disabled} beforeNavigate={beforeNavigate} />
      }
    />
  );
}
