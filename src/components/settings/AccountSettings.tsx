"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { EditProfileForm } from "@/components/shared/EditProfileForm";
import { IconAction } from "@/components/ui/IconAction";
import { useStore } from "@/state/store";
import { accountSections, type AccountSection } from "./account-sections";
import { AppearanceSettings } from "./AppearanceSettings";
import { NotificationSettings } from "./NotificationSettings";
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
  const user = useStore((s) => s.user);
  const t = useTranslations("settingsPage");
  const [editing, setEditing] = useState(false);
  return (
    <div className="space-y-4">
      {section === "profile" && (
        <section className="rounded-[14px] border border-edge bg-card p-4">
          {editing ? (
            <EditProfileForm onDone={() => setEditing(false)} />
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <IconAction
                action="edit"
                className="rounded-[10px] bg-primary text-onprimary"
                label={t("editProfile")}
                type="button"
                onClick={() => setEditing(true)}
              />
            </div>
          )}
        </section>
      )}
      {section === "security" && <SecurityPanel />}
      {section === "appearance" && <AppearanceSettings />}
      {section === "notifications" && <NotificationSettings />}
    </div>
  );
}
