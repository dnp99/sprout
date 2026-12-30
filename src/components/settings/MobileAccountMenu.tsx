"use client";

import { useState } from "react";
import { Palette, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { HeaderMenu, HeaderMenuItem } from "@/components/ui/HeaderMenu";
import { useStore } from "@/state/store";
import { AppearanceDialog } from "./AppearanceDialog";
import { LogoutAction } from "./LogoutAction";

/** How a menu reaches the open ledger's Settings page. */
export interface SettingsLink {
  context: "personal" | "group";
  disabled?: boolean;
  onOpen: () => void;
}

/** Phones reach Settings from the avatar. Everything is on that one page; Appearance is
 *  here as well because people change it often, and opens over the page they are on. */
export function MobileAccountMenu({ settings }: { settings: SettingsLink }) {
  const t = useTranslations();
  const user = useStore((s) => s.user);
  const [appearance, setAppearance] = useState(false);
  return (
    <>
      <HeaderMenu
        label={t("settingsNavigation.accountMenu")}
        context={settings.context}
        triggerClassName="account-avatar-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        trigger={
          <Avatar
            className="account-avatar"
            size={40}
            initial={(user.name || user.greetingName).trim().slice(0, 1)}
          />
        }
      >
        <HeaderMenuItem
          icon={Settings}
          disabled={settings.disabled}
          onSelect={() => settings.onOpen()}
        >
          {t("nav.settings")}
        </HeaderMenuItem>
        <HeaderMenuItem
          icon={Palette}
          disabled={settings.disabled}
          onSelect={() => setAppearance(true)}
        >
          {t("settingsPage.appearance")}
        </HeaderMenuItem>
        <div className="mt-1 border-t border-edge pt-1">
          <LogoutAction className="flex min-h-11 w-full items-center gap-2 rounded-[8px] px-2 text-label font-medium hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
        </div>
      </HeaderMenu>
      {appearance && (
        <AppearanceDialog context={settings.context} onClose={() => setAppearance(false)} />
      )}
    </>
  );
}
