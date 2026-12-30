"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AppearanceDialog } from "./AppearanceDialog";
import { LogoutAction } from "./LogoutAction";
import { ChevronUp, Palette, Settings, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { AccountEmoji } from "@/components/ui/LedgerEmoji";
import { Popover } from "@/components/ui/Popover";
import { moveMenuFocus } from "@/lib/menu-focus";
import type { SettingsLink } from "./MobileAccountMenu";
import { WhatsNewDialog } from "./WhatsNew";

const menuItemClassName =
  "flex min-h-11 w-full items-center gap-3 rounded-[8px] px-3 text-left text-[13px] font-medium hover:bg-track focus-visible:bg-track focus-visible:outline-none disabled:opacity-50";

/** The rail's Account menu, with the same entries as the phone avatar menu. */
export function DesktopAccountMenu({
  settings,
  compact = false,
}: {
  settings: SettingsLink;
  compact?: boolean;
}) {
  const t = useTranslations("settingsPage");
  const nav = useTranslations("nav");
  const whatsNew = useTranslations("whatsNew");
  const [open, setOpen] = useState(false);
  const [appearance, setAppearance] = useState(false);
  const [news, setNews] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [open]);
  const items = [
    { label: whatsNew("menu"), icon: Sparkles, onSelect: () => setNews(true) },
    { label: nav("settings"), icon: Settings, onSelect: () => settings.onOpen() },
    { label: t("appearance"), icon: Palette, onSelect: () => setAppearance(true) },
  ];
  return (
    <Popover open={open} onClose={close}>
      <button
        ref={trigger}
        type="button"
        aria-label={t("account")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title={compact ? t("account") : undefined}
        onClick={() => setOpen(!open)}
        className={`flex min-h-11 w-full items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-ink transition hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${compact ? "justify-center px-0" : ""}`}
      >
        <AccountEmoji size={17} />
        {!compact && (
          <>
            <span className="flex-1 text-left">{t("account")}</span>
            <ChevronUp size={15} className={open ? "rotate-180" : ""} />
          </>
        )}
      </button>
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={t("account")}
          className="absolute bottom-full left-0 z-[60] mb-2 w-60 rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg"
          onKeyDown={(event) => moveMenuFocus(event, menu.current)}
        >
          {items.map(({ label, icon: Icon, onSelect }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              disabled={settings.disabled}
              onClick={() => {
                close();
                onSelect();
              }}
              className={menuItemClassName}
            >
              <Icon size={16} strokeWidth={2} />
              {label}
            </button>
          ))}
          <div className="mt-1 border-t border-edge pt-1">
            <LogoutAction className={menuItemClassName} />
          </div>
        </div>
      )}
      {news && <WhatsNewDialog onDone={() => setNews(false)} />}
      {appearance && (
        <AppearanceDialog context={settings.context} onClose={() => setAppearance(false)} />
      )}
    </Popover>
  );
}
