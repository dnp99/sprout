"use client";

import { AccountHeader } from "@/components/shared/AccountHeader";
import { useTranslations } from "next-intl";
import type { SettingsLink } from "@/components/settings/MobileAccountMenu";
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
  settings,
  onNavigate,
  section = "overview",
}: {
  /** Absent in the group directory. */
  id?: string;
  name?: string;
  members?: GroupMember[];
  disabled: boolean;
  beforeNavigate: () => boolean | Promise<boolean>;
  settings: SettingsLink;
  onNavigate?: (href: string) => void;
  section?: string;
}) {
  const t = useTranslations("nav");
  const g = useTranslations("groups");
  const title = !id
    ? g("title")
    : section === "settlements"
      ? g("settlements")
      : t(section === "bills" ? "billsShort" : section);
  return (
    <AccountHeader
      settings={settings}
      onNavigate={onNavigate}
      identityTitle={title}
      identityDetail={id ? <GroupMembersLine members={members} canOpen /> : undefined}
      transactionContext={
        <ContextSwitch group groupName={name} disabled={disabled} beforeNavigate={beforeNavigate} />
      }
    />
  );
}
