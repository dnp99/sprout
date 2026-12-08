"use client";
import { useTranslations } from "next-intl";
import { AccountHeader } from "@/components/shared/AccountHeader";
import { ContextSwitch } from "@/components/groups/ContextSwitch";
import type { MobileScreen } from "@/lib/types";

const titles: Partial<Record<MobileScreen, string>> = {
  home: "overview",
  history: "transactions",
  categories: "budget",
  goals: "goals",
  trends: "trends",
  settings: "settings",
  bills: "billsShort",
  import: "import",
};

/** Primary tabs share Transactions' page identity, including Overview.
 * Detail/editor screens keep their own existing back/title navigation. */
export function MobileAccountHeader({ screen }: { screen: MobileScreen }) {
  const t = useTranslations("nav");
  const title = titles[screen];
  const switcher = <ContextSwitch inlineHeader={Boolean(title)} />;
  return (
    <AccountHeader
      identityTitle={title ? t(title) : undefined}
      transactionContext={title ? switcher : undefined}
      ledgerContext={switcher}
    />
  );
}
