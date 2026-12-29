"use client";
import type { GroupMember } from "@/lib/groups/dto";
import { GroupMembersLine } from "./GroupMembersLine";
import { useTranslations } from "next-intl";

/** The page title, then who shares the ledger. Personal shows only its title. */
export function GroupSectionTitle({
  section,
  name,
  members,
}: {
  section: string;
  name?: string;
  members?: GroupMember[];
}) {
  const nav = useTranslations("nav");
  const t = useTranslations("groups");
  const titles = useTranslations("titles");
  return (
    <div className="min-w-0">
      <h1 className="flex items-center gap-2.5 break-words text-[20px] font-bold leading-tight lg:text-[24px]">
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
      <GroupMembersLine name={name || t("title")} members={members} canOpen />
    </div>
  );
}
