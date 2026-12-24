"use client";
import { useTranslations } from "next-intl";
import { PersonalEmoji } from "@/components/ui/LedgerEmoji";
import { firstGrapheme } from "@/lib/emoji";
import { splitGroupName } from "@/lib/groups/group-name";

/** First visible character of a group name, for its badge. Falls back to "?"
 * so an empty or emoji-only-whitespace name still renders a stable badge.
 * A group's emoji is its first character, so it becomes the badge. */
export function ledgerInitial(name: string) {
  const first = firstGrapheme(name.trim());
  return first ? first.toLocaleUpperCase() : "?";
}

/**
 * Desktop "where am I" eyebrow above the page title: a badge plus the ledger
 * name. It sits above the title (not under it) so the household reads first and
 * the page second; the sidebar can collapse to icons, so the header must carry
 * the name. Mobile already names the ledger in its own header.
 */
export function DesktopLedgerEyebrow({ group = false, name }: { group?: boolean; name?: string }) {
  const t = useTranslations("groups");
  const stored = name || t("groupSpace");
  // The badge already shows a group's emoji, so the text beside it does not repeat it.
  const label = group ? splitGroupName(stored).label : t("personal");
  return (
    <p className="ledger-eyebrow hidden min-w-0 items-center gap-2 lg:flex">
      <span className="ledger-eyebrow-badge" aria-hidden="true">
        {group ? ledgerInitial(stored) : <PersonalEmoji size={12} />}
      </span>
      <span className="sr-only">{t(group ? "groupSpace" : "personalSpace")}: </span>
      <span className="ledger-name min-w-0 truncate" title={label}>
        {label}
      </span>
    </p>
  );
}
