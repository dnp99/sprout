"use client";

import { useTranslations } from "next-intl";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { useMobileNavHeight } from "@/hooks/useMobileNavHeight";
import { MOBILE_LEDGER_TABS } from "./ledger-navigation";
import { NAV_ICON, NAV_ICON_SELECTED } from "./nav-icons";

/** Both ledgers measure the same pinned navigation, including the safe area.
 * Tabs show icons only; `collapsed` drops the visible label while each tab keeps
 * its accessible name and gains a matching tooltip, as in the collapsed rail. */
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
      ref={measure}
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
            collapsed
            data-destination={tab.id}
            active={selected}
            label={t(tab.labelKey)}
            icon={<Icon size={22} strokeWidth={2} aria-hidden="true" />}
            disabled={disabled}
            onClick={() => onSelect(tab)}
          />
        );
      })}
    </Navigation>
  );
}
