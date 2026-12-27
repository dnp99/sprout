"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { EditProfileForm } from "@/components/shared/EditProfileForm";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { IconAction } from "@/components/ui/IconAction";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useStore } from "@/state/store";
import { accountSections, type AccountSection } from "./account-sections";
import { EditedHighlightSetting } from "./EditedHighlightSetting";
import { HomeNotesSetting } from "./HomeNotesSetting";
import { NotificationSettings } from "./NotificationSettings";
import { SecurityPanel } from "./SecurityPanel";
import type { SettingsSection } from "./SettingsWorkspace";
import { VisualThemePicker } from "./VisualThemePicker";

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
  const themePref = useStore((s) => s.themePref);
  const setThemePref = useStore((s) => s.setThemePref);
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
      {section === "appearance" && (
        <section className="space-y-4 rounded-[14px] border border-edge bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">{t("visualTheme.label")}</span>
            <VisualThemePicker />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">{t("appearance")}</span>
            <SegmentedControl
              label={t("appearance")}
              value={themePref}
              onChange={setThemePref}
              options={(["system", "light", "dark"] as const).map((value) => ({
                value,
                label: t(`theme.${value === "system" ? "auto" : value}`),
              }))}
              shape="rounded"
              size="compact"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">{t("language")}</span>
            <LanguageToggle />
          </div>
          <div className="border-t border-edge pt-2">
            <EditedHighlightSetting />
            <HomeNotesSetting />
          </div>
        </section>
      )}
      {section === "notifications" && <NotificationSettings />}
    </div>
  );
}
