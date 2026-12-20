"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Settings, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/overlays";
import { Popover } from "@/components/ui/Popover";
import { moveMenuFocus } from "@/lib/menu-focus";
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

const itemClass = "ledger-switch-option w-full text-left text-label";

/** Phones reach every kind of settings from the avatar. The two headings matter:
 * they separate what changes this space (and, in a group, everyone in it) from
 * what changes only the signed-in person's account. */
export function MobileAccountMenu({ space }: { space?: SpaceSettingsLinks }) {
  const t = useTranslations("settingsNavigation");
  const account = useTranslations("settingsPage");
  const user = useStore((s) => s.user);
  const [position, setPosition] = useState<{ top: number; right: number; maxHeight: number }>();
  const [section, setSection] = useState<AccountSection | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = Boolean(position);
  const dismiss = useCallback(() => setPosition(undefined), []);
  const close = useCallback(() => {
    dismiss();
    trigger.current?.focus();
  }, [dismiss]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    // The menu is anchored to a header that scrolls away with the page.
    const scroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) dismiss();
    };
    window.addEventListener("resize", dismiss);
    document.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("scroll", scroll, true);
    };
  }, [open, dismiss]);

  function toggle(anchor: HTMLButtonElement) {
    if (open) return close();
    const rect = anchor.getBoundingClientRect();
    setPosition({
      top: rect.bottom + 6,
      right: Math.max(12, document.documentElement.clientWidth - rect.right),
      maxHeight: Math.max(44, window.innerHeight - rect.bottom - 18),
    });
  }

  function choose(action: () => void) {
    close();
    action();
  }

  return (
    <>
      <Popover open={open} onClose={dismiss} portalBoundary={menu} className="relative shrink-0">
        <button
          ref={trigger}
          type="button"
          aria-label={t("accountMenu")}
          title={t("accountMenu")}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={(event) => toggle(event.currentTarget)}
          className="account-avatar-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Avatar
            className="account-avatar"
            size={40}
            initial={(user.name || user.greetingName).trim().slice(0, 1)}
          />
        </button>
        {position &&
          createPortal(
            <div
              ref={menu}
              id={id}
              role="menu"
              aria-label={t("accountMenu")}
              data-ledger-context={space?.kind ?? "personal"}
              className="ledger-switch-menu fixed z-[80] w-[min(268px,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg"
              style={position}
              onKeyDown={(event) => {
                if (event.key === "Escape" || event.key === "Tab") {
                  if (event.key === "Escape") event.preventDefault();
                  event.stopPropagation();
                  close();
                } else moveMenuFocus(event, menu.current);
              }}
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
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    disabled={space.disabled}
                    className={itemClass}
                    onClick={() => choose(space.onOpen)}
                  >
                    <Settings size={16} strokeWidth={2} aria-hidden="true" />
                    {t(space.kind === "group" ? "groupSettings" : "personalSettings")}
                  </button>
                  {space.onMembers && (
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={space.disabled}
                      className={itemClass}
                      onClick={() => choose(space.onMembers!)}
                    >
                      <Users size={16} strokeWidth={2} aria-hidden="true" />
                      {t("members")}
                    </button>
                  )}
                </div>
              )}
              <div role="group" aria-labelledby={`${id}-account`}>
                <p id={`${id}-account`} className="px-2 pb-1 pt-2 text-meta text-muted">
                  {t("yourAccount")}
                </p>
                {accountSections.map(({ id: key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    className={itemClass}
                    onClick={() => choose(() => setSection(key))}
                  >
                    <Icon size={16} strokeWidth={2} aria-hidden="true" />
                    {account(label)}
                  </button>
                ))}
              </div>
              <div className="sticky -bottom-1.5 -mb-1.5 mt-1 border-t border-edge bg-card pb-1.5 pt-1">
                <LogoutAction menuItemClassName="flex min-h-11 w-full items-center gap-2 rounded-[8px] px-2 text-label font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
              </div>
            </div>,
            document.body,
          )}
      </Popover>
      {section && (
        <Modal
          className="account-settings-dialog"
          title={account("account")}
          width={760}
          onClose={() => {
            setSection(null);
            trigger.current?.focus();
          }}
        >
          <AccountSettings section={section} />
        </Modal>
      )}
    </>
  );
}
