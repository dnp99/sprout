"use client";

import { useId, useRef, useState } from "react";
import { Settings, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/overlays";
import { HeaderMenu, HeaderMenuItem } from "@/components/ui/HeaderMenu";
import { useStore } from "@/state/store";
import { AccountSettings } from "./AccountSettings";
import { accountSections, type AccountSection } from "./account-sections";
import { LogoutAction } from "./LogoutAction";

/** The space whose settings the menu offers. Omitted where no space is open. */
export interface SpaceSettingsLinks {
  kind: "personal" | "group";
  name: string;
  disabled?: boolean;
  onOpen: () => void;
  onMembers?: () => void;
}

/** Phones reach every kind of settings from the avatar. The two headings matter:
 * they separate what changes this space (and, in a group, everyone in it) from
 * what changes only the signed-in person's account. */
export function MobileAccountMenu({ space }: { space?: SpaceSettingsLinks }) {
  const t = useTranslations("settingsNavigation");
  const account = useTranslations("settingsPage");
  const user = useStore((s) => s.user);
  const [section, setSection] = useState<AccountSection | null>(null);
  const id = useId();
  const trigger = useRef<HTMLSpanElement>(null);

  return (
    <>
      <HeaderMenu
        label={t("accountMenu")}
        context={space?.kind ?? "personal"}
        triggerClassName="account-avatar-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        trigger={
          <span ref={trigger} className="contents">
            <Avatar
              className="account-avatar"
              size={40}
              initial={(user.name || user.greetingName).trim().slice(0, 1)}
            />
          </span>
        }
      >
        {space && (
          <div
            role="group"
            aria-labelledby={`${id}-space`}
            className="mb-1 border-b border-edge pb-1"
          >
            <p
              id={`${id}-space`}
              title={space.name}
              className="truncate px-2 pb-1 pt-2 text-meta text-muted"
            >
              {space.name}
            </p>
            <HeaderMenuItem icon={Settings} disabled={space.disabled} onSelect={space.onOpen}>
              {t(space.kind === "group" ? "groupSettings" : "personalSettings")}
            </HeaderMenuItem>
            {space.onMembers && (
              <HeaderMenuItem icon={Users} disabled={space.disabled} onSelect={space.onMembers!}>
                {t("members")}
              </HeaderMenuItem>
            )}
          </div>
        )}
        <div role="group" aria-labelledby={`${id}-account`}>
          <p id={`${id}-account`} className="px-2 pb-1 pt-2 text-meta text-muted">
            {t("yourAccount")}
          </p>
          {accountSections.map(({ id: key, label, icon: Icon }) => (
            <HeaderMenuItem key={key} icon={Icon} onSelect={() => setSection(key)}>
              {account(label)}
            </HeaderMenuItem>
          ))}
        </div>
        <div className="sticky -bottom-1.5 -mb-1.5 mt-1 border-t border-edge bg-card pb-1.5 pt-1">
          <LogoutAction menuItemClassName="flex min-h-11 w-full items-center gap-2 rounded-[8px] px-2 text-label font-medium hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
        </div>
      </HeaderMenu>
      {section && (
        <Modal
          className="account-settings-dialog"
          title={account("account")}
          width={760}
          onClose={() => {
            setSection(null);
            trigger.current?.closest("button")?.focus();
          }}
        >
          <AccountSettings section={section} />
        </Modal>
      )}
    </>
  );
}
