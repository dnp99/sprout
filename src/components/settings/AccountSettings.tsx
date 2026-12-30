"use client";
import { useTranslations } from "next-intl";
import { accountSections, type AccountSection } from "./account-sections";
import { AppearanceSettings } from "./AppearanceSettings";
import { NotificationSettings } from "./NotificationSettings";
import { ProfileCard } from "./ProfileCard";
import { SecurityPanel } from "./SecurityPanel";
import type { SettingsSection } from "./SettingsWorkspace";

/** The signed-in person's own settings, listed on every ledger's Settings page. They
 *  affect nobody else, so in a group they stay under their own heading. `shown` is false
 *  in the hidden one of the phone and desktop layouts, whose forms must not load too. */
export function useAccountSections(shown = true): SettingsSection[] {
  const t = useTranslations("settingsPage");
  return accountSections.map(({ id, label, icon }) => ({
    id,
    label: t(label),
    icon,
    area: "account",
    content: shown && <AccountSectionContent section={id} />,
  }));
}

function AccountSectionContent({ section }: { section: AccountSection }) {
  return (
    <div className="space-y-4">
      {section === "profile" && <ProfileCard />}
      {section === "security" && <SecurityPanel />}
      {section === "appearance" && <AppearanceSettings />}
      {section === "notifications" && <NotificationSettings />}
    </div>
  );
}
