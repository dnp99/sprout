"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { useMobileNavHeight } from "@/hooks/useMobileNavHeight";
import { useScrollingDown } from "@/hooks/useScrollingDown";
import { MOBILE_LEDGER_TABS } from "./ledger-navigation";
import { NAV_ICON, NAV_ICON_SELECTED } from "./nav-icons";

/** Both ledgers measure the same pinned navigation, including the safe area.
 * Scrolling down leaves only the icons; each tab keeps its accessible name. */
export function LedgerMobileTabs({
  active,
  onSelect,
  disabled = false,
  label,
}: {
  active: string | null;
  onSelect: (tab: (typeof MOBILE_LEDGER_TABS)[number]) => void;
  disabled?: boolean;
  label?: string;
}) {
  const t = useTranslations("nav");
  const measure = useMobileNavHeight();
  const { marker: markerRef, down, reset } = useScrollingDown<HTMLElement>(active);
  const ref = useCallback(
    (bar: HTMLElement | null) => {
      markerRef.current = bar;
      measure(bar);
    },
    [markerRef, measure],
  );
  const activeTab =
    active === "goals"
      ? "budget"
      : ["bills", "import", "settlements"].includes(active ?? "")
        ? "transactions"
        : active;
  return (
    <Navigation
      layout="mobile"
      aria-label={label}
      ref={ref}
      data-compact={down}
      onFocus={(event) => {
        // Keyboard users get the labels back; a tap also focuses, but keeps them away.
        if (event.target.matches(":focus-visible")) reset();
      }}
      className="mobile-bottom-nav lg:hidden"
    >
      {MOBILE_LEDGER_TABS.map((tab) => {
        // Same glyphs as the desktop sidebar (shared NAV_ICON), so the two
        // surfaces read as one navigation system. Selected closed shapes go solid.
        const selected = activeTab === tab.id;
        const Icon = (selected && NAV_ICON_SELECTED[tab.id]) || NAV_ICON[tab.id];
        return (
          <NavigationItem
            key={tab.id}
            variant="mobile"
            data-destination={tab.id}
            active={selected}
            // What people see is also what they can say to a voice assistant.
            label={t(tab.id === "transactions" ? "records" : tab.labelKey)}
            icon={<Icon size={22} strokeWidth={2} aria-hidden="true" />}
            disabled={disabled}
            onClick={() => onSelect(tab)}
          >
            {tab.id === "budget" ? t("budget") : undefined}
          </NavigationItem>
        );
      })}
    </Navigation>
  );
}
