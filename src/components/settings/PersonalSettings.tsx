"use client";

import { BookOpen, BriefcaseBusiness, KeyRound, Sparkles, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useDesktop } from "@/hooks/useDesktop";
import { SettingsWorkspace, showSettingsSection } from "./SettingsWorkspace";
import { PersonalCategorySettings } from "./PersonalCategorySettings";
import { BanksCard } from "./banks/BanksCard";
import { ConnectedApps } from "./ConnectedApps";
import { RulesPanel } from "./RulesPanel";
import { BusinessesPanel } from "./BusinessesPanel";
import { GettingStartedPanel } from "./GettingStartedPanel";
import { PwaInstallCard } from "./PwaInstallCard";
import { WhatsNewCard } from "./WhatsNew";
import { isBankReturn } from "./banks/plaid-link";

/** Personal capture stays explicitly scoped here; account preferences live in Account. */
export function PersonalSettings({ mobile = false }: { mobile?: boolean }) {
  const t = useTranslations("settingsNavigation");
  // The phone and desktop layouts are both on the page, one hidden. Only the
  // visible one may connect a bank, or the result would land in the hidden copy.
  const shown = useDesktop() !== mobile;
  // A bank that returns here after sign-in cannot name a section in its address.
  useEffect(() => {
    if (isBankReturn()) showSettingsSection("connected-apps");
  }, []);
  return (
    <SettingsWorkspace
      sections={[
        {
          id: "categories",
          label: t("categories"),
          icon: Tags,
          content: <PersonalCategorySettings />,
        },
        { id: "rules", label: t("rules"), icon: Tags, content: <RulesPanel /> },
        {
          id: "businesses",
          label: t("businesses"),
          icon: BriefcaseBusiness,
          content: <BusinessesPanel />,
        },
        {
          id: "connected-apps",
          label: t("capture"),
          icon: KeyRound,
          content: (
            <>
              {shown && <BanksCard />}
              <p className="text-body text-muted">{t("captureHint")}</p>
              <ConnectedApps />
            </>
          ),
        },
        {
          id: "learning",
          label: t("learning"),
          icon: BookOpen,
          area: "app",
          content: <GettingStartedPanel mobile={mobile} />,
        },
        {
          id: "app",
          label: t("appInfo"),
          icon: Sparkles,
          area: "app",
          content: (
            <>
              <PwaInstallCard />
              <WhatsNewCard />
            </>
          ),
        },
      ]}
    />
  );
}
