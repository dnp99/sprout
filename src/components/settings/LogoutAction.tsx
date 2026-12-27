"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

/** The last row of both account menus. It leaves at once, without a confirmation. */
export function LogoutAction({ className }: { className: string }) {
  const t = useTranslations("settingsPage");
  return (
    <a role="menuitem" href="/logout" className={`${className} text-danger`}>
      <LogOut size={16} strokeWidth={2} aria-hidden="true" />
      {t("logout")}
    </a>
  );
}
