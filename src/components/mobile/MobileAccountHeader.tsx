"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountHeader } from "@/components/shared/AccountHeader";
import { ContextSwitch } from "@/components/groups/ContextSwitch";
import { openPersonalSettings } from "@/components/settings/open-settings";
import type { MobileScreen } from "@/lib/types";

const titles: Partial<Record<MobileScreen, string>> = {
  home: "overview",
  history: "transactions",
  accounts: "accounts",
  accountDetail: "accounts",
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
  const router = useRouter();
  const title = titles[screen];
  const switcher = <ContextSwitch />;
  return (
    <AccountHeader
      identityTitle={title ? t(title) : undefined}
      transactionContext={title ? switcher : undefined}
      ledgerContext={switcher}
      settings={{
        context: "personal",
        onOpen: (section) => openPersonalSettings(section, screen === "settings", router.push),
      }}
    />
  );
}
