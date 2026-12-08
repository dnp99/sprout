"use client";

import { useTranslations } from "next-intl";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { useMobileNavHeight } from "@/hooks/useMobileNavHeight";
import { MOBILE_LEDGER_TABS } from "./ledger-navigation";

/** Both ledgers measure the same pinned navigation, including the safe area. */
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
  const ref = useMobileNavHeight();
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
      className="mobile-bottom-nav lg:hidden"
    >
      {MOBILE_LEDGER_TABS.map((tab) => (
        <NavigationItem
          key={tab.id}
          variant="mobile"
          data-destination={tab.id}
          active={activeTab === tab.id}
          label={t(tab.labelKey)}
          icon={<tab.icon size={18} strokeWidth={tab.id === "overview" ? 2.5 : 2} />}
          disabled={disabled}
          onClick={() => onSelect(tab)}
        >
          {tab.id === "budget" ? (
            <>
              <span className="phone-nav-label">{t("budgetsMobile")}</span>
              <span className="tablet-nav-label">{t(tab.labelKey)}</span>
            </>
          ) : undefined}
        </NavigationItem>
      ))}
    </Navigation>
  );
}
