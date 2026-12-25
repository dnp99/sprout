"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

/** One logout treatment keeps account and ledger settings aligned in all palettes. */
export function LogoutAction({ menuItemClassName }: { menuItemClassName?: string }) {
  const t = useTranslations("settingsPage");
  const layout =
    menuItemClassName ??
    "action-button inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-danger px-4 text-[13px] font-semibold";
  return (
    <a
      role={menuItemClassName ? "menuitem" : undefined}
      aria-label={t("logout")}
      href="/logout"
      className={`${layout} text-danger`}
    >
      <LogOut size={16} strokeWidth={2} aria-hidden="true" />
      {t("logout")}
    </a>
  );
}
