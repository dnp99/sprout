"use client";

import { AccountHeader } from "@/components/shared/AccountHeader";
import { useTranslations } from "next-intl";
import { ContextSwitch } from "./ContextSwitch";

/** Keep the full group name in page identity, where it can wrap. */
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
      identitySubtitle={name}
      transactionContext={
        <ContextSwitch group groupName={name} disabled={disabled} beforeNavigate={beforeNavigate} />
      }
    />
  );
}
