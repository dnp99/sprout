"use client";
import { useTranslations } from "next-intl";
import { GroupEmoji, PersonalEmoji } from "@/components/ui/LedgerEmoji";
import { splitGroupName } from "@/lib/groups/group-name";

/**
 * Desktop "where am I" eyebrow above the page title: the emoji and ledger
 * name. It sits above the title (not under it) so the household reads first and
 * the page second; the sidebar can collapse to icons, so the header must carry
 * the name. Mobile already names the ledger in its own header.
 */
export function DesktopLedgerEyebrow({ group = false, name }: { group?: boolean; name?: string }) {
  const t = useTranslations("groups");
  const stored = name || t("groupSpace");
  // The icon already shows a group's emoji, so the text beside it does not repeat it.
  const label = group ? splitGroupName(stored).label : t("personal");
  return (
    <p className="ledger-eyebrow hidden min-w-0 items-center gap-2 lg:flex">
      {group ? <GroupEmoji name={stored} /> : <PersonalEmoji />}
      <span className="sr-only">{t(group ? "groupSpace" : "personalSpace")}: </span>
      <span className="ledger-name min-w-0 truncate" title={label}>
        {label}
      </span>
    </p>
  );
}
