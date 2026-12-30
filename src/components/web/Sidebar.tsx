"use client";

import { NotificationBell } from "@/components/notifications/NotificationBell";
import { DesktopAccountMenu } from "@/components/settings/DesktopAccountMenu";
import type { SettingsLink } from "@/components/settings/MobileAccountMenu";
import { openPersonalSettings } from "@/components/settings/open-settings";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { ContextSwitch } from "@/components/groups/ContextSwitch";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSidebarCollapsed } from "@/components/shared/useSidebarCollapsed";
import { ChevronLeft, ChevronRight, Sprout } from "lucide-react";
import { useTranslations } from "next-intl";
import { navIcon } from "@/components/shared/nav-icons";
import { PERSONAL_PAGES } from "./personal-pages";
import { hasBankAccess, useBankSync } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";

export function Sidebar() {
  const router = useRouter();
  const { webView, set } = useStore(
    useShallow((s) => ({
      webView: s.webView,
      set: s.set,
    })),
  );
  const t = useTranslations("nav");
  const { collapsed, toggle } = useSidebarCollapsed();
  // Accounts is only for people with bank sync, or with a bank left to disconnect.
  const banks = hasBankAccess(useBankSync(useDesktop()).status);
  const settings: SettingsLink = {
    context: "personal",
    onOpen: (section) => openPersonalSettings(section ?? null, webView === "settings", router.push),
  };
  return (
    <div
      className={`relative z-30 flex flex-none flex-col border-r border-edge bg-sidebar py-5 transition-[width] duration-200 ${
        collapsed ? "w-[68px] px-2" : "w-[232px] px-[14px]"
      }`}
    >
      <div className={`flex items-center ${collapsed ? "flex-col gap-1" : "justify-between pl-2"}`}>
        <Link
          href="/home"
          onClick={() => set({ webView: "overview" })}
          aria-label="Sprout home"
          className={`flex items-center ${collapsed ? "justify-center" : "gap-2"}`}
        >
          <Sprout size={22} strokeWidth={2} className="text-primary" aria-hidden="true" />
          {!collapsed && (
            <span className="text-lg font-bold tracking-[-0.01em] text-primary">Sprout</span>
          )}
        </Link>
        <NotificationBell layout="rail" settings={settings} />
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
        title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
        className="absolute -right-[15px] top-1/2 z-40 flex h-[30px] w-[30px] -translate-y-1/2 items-center justify-center rounded-full border border-edge bg-card text-muted shadow-sm transition hover:bg-track hover:text-ink active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
      >
        {collapsed ? (
          <ChevronRight size={16} strokeWidth={2} />
        ) : (
          <ChevronLeft size={16} strokeWidth={2} />
        )}
      </button>

      <div className="mt-4">
        <ContextSwitch desktop collapsed={collapsed} />
      </div>
      <Navigation layout="rail" className="mt-[22px]" aria-label={t("overview")}>
        {PERSONAL_PAGES.filter((item) => banks || item.view !== "accounts").map((item) => {
          const active =
            webView === item.view || (item.view === "transactions" && webView === "bills");
          const Icon = navIcon(item.icon, active);
          return (
            <NavigationItem
              key={item.view}
              active={active}
              collapsed={collapsed}
              label={t(item.labelKey)}
              icon={<Icon size={17} strokeWidth={2} />}
              onClick={() => set({ webView: item.view })}
            />
          );
        })}
      </Navigation>
      <div className="mt-auto border-t border-edge pt-3">
        <DesktopAccountMenu compact={collapsed} settings={settings} />
      </div>
    </div>
  );
}
