"use client";

import { AccountHeader } from "@/components/shared/AccountHeader";
import { useTranslations } from "next-intl";
import { ContextSwitch } from "./ContextSwitch";

/** Mobile names the selected group in the compact ledger switcher. */
export function GroupAccountHeader({
  name,
  disabled,
  beforeNavigate,
  section = "overview",
}: {
  name?: string;
  disabled: boolean;
  beforeNavigate: () => boolean | Promise<boolean>;
  section?: string;
}) {
  const t = useTranslations("nav");
  const g = useTranslations("groups");
  const title =
    section === "settlements" ? g("settlements") : t(section === "bills" ? "billsShort" : section);
  return (
    <AccountHeader
      identityTitle={title}
      transactionContext={
        <ContextSwitch
          group
          inlineHeader
          groupName={name}
          disabled={disabled}
          beforeNavigate={beforeNavigate}
        />
      }
    />
  );
}
