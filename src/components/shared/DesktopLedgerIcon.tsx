"use client";
import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";

/** First visible character of a group name, for its badge. Falls back to "?"
 * so an empty or emoji-only-whitespace name still renders a stable badge.
 * Segments by grapheme: emojis such as 🏖️ span several code points, and taking only
 * the first would show a different or monochrome symbol. */
export function ledgerInitial(name: string) {
  const first = new Intl.Segmenter().segment(name.trim())[Symbol.iterator]().next().value?.segment;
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
  const label = group ? name || t("groupSpace") : t("personal");
  return (
    <p className="ledger-eyebrow hidden min-w-0 items-center gap-2 lg:flex">
      <span className="ledger-eyebrow-badge" aria-hidden="true">
        {group ? (
          ledgerInitial(label)
        ) : (
          <UserRound size={12} strokeWidth={2.25} fill="currentColor" />
        )}
      </span>
      <span className="sr-only">{t(group ? "groupSpace" : "personalSpace")}: </span>
      <span className="ledger-name min-w-0 truncate" title={label}>
        {label}
      </span>
    </p>
  );
}
