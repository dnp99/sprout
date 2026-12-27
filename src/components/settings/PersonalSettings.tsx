"use client";

import { BookOpen, BriefcaseBusiness, KeyRound, Landmark, Sparkles, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useDesktop } from "@/hooks/useDesktop";
import { holdBankReturn, isBankReturn } from "@/components/accounts/plaid-link";
import { hasBankAccess, useBankSync } from "@/hooks/useBankSync";
import { useStore } from "@/state/store";
import { useAccountSections } from "./AccountSettings";
import { AccountsLink } from "./AccountsLink";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { PersonalCategorySettings } from "./PersonalCategorySettings";
import { ConnectedApps } from "./ConnectedApps";
import { RulesPanel } from "./RulesPanel";
import { BusinessesPanel } from "./BusinessesPanel";
import { GettingStartedPanel } from "./GettingStartedPanel";
import { PwaInstallCard } from "./PwaInstallCard";
import { WhatsNewCard } from "./WhatsNew";

/** Everything a person can set outside a group: the Personal ledger, then their account. */
export function PersonalSettings({ mobile = false }: { mobile?: boolean }) {
  const t = useTranslations("settingsNavigation");
  const groups = useTranslations("groups");
  const set = useStore((s) => s.set);
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const banks = hasBankAccess(useBankSync(shown).status);
  const account = useAccountSections(shown);
  // Banks with their own sign-in page return here, the only address Plaid allows.
  // Accounts then finishes the connection. The second layout finds nothing left to do.
  useEffect(() => {
    if (!isBankReturn()) return;
    holdBankReturn();
    set({ webView: "accounts", mobileScreen: "accounts" });
  }, [set]);
  return (
    <SettingsWorkspace
      ledger={groups("personal")}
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
        ...(banks
          ? [{ id: "banks", label: t("banks"), icon: Landmark, content: <AccountsLink /> }]
          : []),
        {
          id: "connected-apps",
          label: t("capture"),
          icon: KeyRound,
          content: (
            <>
              <p className="text-body text-muted">{t("captureHint")}</p>
              <ConnectedApps />
            </>
          ),
        },
        ...account,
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
