"use client";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountHeader } from "@/components/shared/AccountHeader";
import { ContextSwitch } from "@/components/groups/ContextSwitch";
import { openPersonalSettings } from "@/components/settings/open-settings";
import { showSettingsSection } from "@/components/settings/SettingsWorkspace";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { useStore } from "@/state/store";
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
  const pathname = usePathname();
  const goMobile = useStore((s) => s.goMobile);
  const openSettings = (section: string | null = null) => {
    if (screen === "settings" || pathname !== "/settings")
      return openPersonalSettings(section, screen === "settings", router.push);
    // An account opened over Settings keeps its address, so a link would do nothing.
    abandonMobileHistoryLayers();
    goMobile("settings");
    showSettingsSection(section);
  };
  const title = titles[screen];
  const switcher = <ContextSwitch />;
  return (
    <AccountHeader
      identityTitle={title ? t(title) : undefined}
      transactionContext={title ? switcher : undefined}
      ledgerContext={switcher}
      settings={{
        context: "personal",
        onOpen: openSettings,
      }}
    />
  );
}
