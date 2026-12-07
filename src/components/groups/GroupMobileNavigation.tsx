"use client";
import { useTranslations } from "next-intl";
import { LedgerMobileTabs } from "@/components/shared/LedgerMobileTabs";

/** Translate shared tab selections into routes for the current group. */
export function GroupMobileNavigation({
  id,
  tab,
  busy,
  onNavigate,
}: {
  id: string;
  tab: string;
  busy: boolean;
  onNavigate: (target: string) => void;
}) {
  const t = useTranslations("groups");
  return (
    <LedgerMobileTabs
      active={tab}
      disabled={busy}
      label={t("groupNavigation")}
      onSelect={(item) => onNavigate(`/groups/${id}${item.id === "overview" ? "" : `/${item.id}`}`)}
    />
  );
}
