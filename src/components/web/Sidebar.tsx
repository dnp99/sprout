"use client";

import { DesktopAccountMenu } from "@/components/settings/DesktopAccountMenu";
import { openPersonalSettings } from "@/components/settings/open-settings";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { ContextSwitch } from "@/components/groups/ContextSwitch";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSidebarCollapsed } from "@/components/shared/useSidebarCollapsed";
import { ChevronLeft, ChevronRight, Sprout, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { WebView } from "@/lib/types";
import { NAV_ICON } from "@/components/shared/nav-icons";
import { hasBankAccess, useBankSync } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";

// Lucide (stroked) icons mirror the design's sidebar glyphs — the app no longer
// uses emoji for navigation. Glyphs come from the shared `NAV_ICON` map so the
// mobile tab bar stays in lockstep; labels come from the `nav` namespace.
const NAV: { view: WebView; icon: LucideIcon; labelKey: string }[] = [
  { view: "overview", icon: NAV_ICON.overview, labelKey: "overview" },
  { view: "transactions", icon: NAV_ICON.transactions, labelKey: "transactions" },
  { view: "accounts", icon: NAV_ICON.accounts, labelKey: "accounts" },
  { view: "categories", icon: NAV_ICON.budget, labelKey: "budget" },
  { view: "trends", icon: NAV_ICON.trends, labelKey: "trends" },
  { view: "goals", icon: NAV_ICON.goals, labelKey: "goals" },
  { view: "import", icon: NAV_ICON.import, labelKey: "import" },
  { view: "settings", icon: NAV_ICON.settings, labelKey: "settings" },
];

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
  return (
    <div
      className={`relative z-30 flex flex-none flex-col border-r border-edge bg-sidebar py-5 transition-[width] duration-200 ${
        collapsed ? "w-[68px] px-2" : "w-[232px] px-[14px]"
      }`}
    >
      <div className={`flex items-center pb-1 ${collapsed ? "justify-center" : "gap-2 px-2"}`}>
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
        {NAV.filter((item) => banks || item.view !== "accounts").map((item) => {
          const active =
            webView === item.view || (item.view === "transactions" && webView === "bills");
          const Icon = item.icon;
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
        <DesktopAccountMenu
          compact={collapsed}
          settings={{
            context: "personal",
            onOpen: (section) => openPersonalSettings(section, webView === "settings", router.push),
          }}
        />
      </div>
    </div>
  );
}
