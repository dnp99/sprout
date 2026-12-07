"use client";
import { DesktopLedgerIcon } from "@/components/shared/DesktopLedgerIcon";
import { useTranslations } from "next-intl";

/** Distinguish the page title from the full name of its shared ledger. */
export function GroupSectionTitle({ section, name }: { section: string; name?: string }) {
  const nav = useTranslations("nav");
  const t = useTranslations("groups");
  const titles = useTranslations("titles");
  return (
    <div className="min-w-0">
      <h1 className="flex items-center gap-2.5 break-words text-[20px] font-bold leading-tight lg:text-[26px]">
        <DesktopLedgerIcon group />
        <span className="lg:hidden">
          {section === "settlements"
            ? t(section)
            : nav(
                section === "bills" ? "billsShort" : section === "budget" ? "budgetGoals" : section,
              )}
        </span>
        <span className="hidden lg:inline">
          {section === "settlements"
            ? t(section)
            : section === "settings" || section === "overview"
              ? nav(section)
              : titles(section === "budget" ? "categories" : section)}
        </span>
      </h1>
      {name && <p className="ledger-name mt-0.5 text-label font-semibold text-ink">{name}</p>}
    </div>
  );
}
