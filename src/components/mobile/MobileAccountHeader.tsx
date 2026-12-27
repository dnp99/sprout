"use client";
import { useTranslations } from "next-intl";
import { AccountHeader } from "@/components/shared/AccountHeader";
import { ContextSwitch } from "@/components/groups/ContextSwitch";
import { showSettingsSection } from "@/components/settings/SettingsWorkspace";
import type { MobileScreen } from "@/lib/types";
import { useStore } from "@/state/store";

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
  const groups = useTranslations("groups");
  const goMobile = useStore((s) => s.goMobile);
  const title = titles[screen];
  const switcher = <ContextSwitch />;
  return (
    <AccountHeader
      identityTitle={title ? t(title) : undefined}
      transactionContext={title ? switcher : undefined}
      ledgerContext={switcher}
      space={{
        kind: "personal",
        name: groups("personal"),
        onOpen: () => (screen === "settings" ? showSettingsSection(null) : goMobile("settings")),
      }}
    />
  );
}
