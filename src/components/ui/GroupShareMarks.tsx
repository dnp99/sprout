"use client";

import { Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { splitGroupName } from "@/lib/groups/group-name";
import { GroupEmoji } from "./LedgerEmoji";
import type { ReactNode } from "react";
import { useFormatters } from "@/i18n/useFormatters";
import type { TransactionGroupLink } from "@/lib/group-personal/dto";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";

/** "40%" for a share basis weight stored in hundredths of a percent. */
export function useSharePercent() {
  const fmt = useFormatters();
  return (link: TransactionGroupLink) =>
    new Intl.NumberFormat(fmt.locale, { style: "percent", maximumFractionDigits: 2 }).format(
      link.basis.weight / 10000,
    );
}

/** "Maple House · 40%". The group's emoji is left out: the badge shows it. */
function useShareLabel() {
  const t = useTranslations("groupPersonal");
  const percent = useSharePercent();
  return (link: TransactionGroupLink) =>
    t("shareTag", {
      group: link.groupName ? splitGroupName(link.groupName).label : t("formerGroup"),
      percent: percent(link),
    });
}

/**
 * A Personal row's category symbol, with a badge on its corner saying where the
 * row came from: the group's emoji for a share of a group expense (plan 036), or
 * a bank for one that bank sync added or matched. The badge lets these rows be
 * spotted while scrolling; RowNote names the group, and the editor names
 * the account. A group share keeps its own badge even when a bank matched it.
 */
export function TxnSymbol({ txn, children }: { txn: Transaction; children: ReactNode }) {
  const t = useTranslations("txns");
  if (!txn.groupLink && !txn.bankAccount) return <>{children}</>;
  return (
    <span className="relative inline-flex">
      {children}
      <span
        aria-hidden="true"
        className="origin-badge absolute -bottom-[9px] -right-[5px] flex h-4 w-4 items-center justify-center rounded-full bg-card text-muted"
      >
        {txn.groupLink ? (
          <GroupEmoji name={txn.groupLink.groupName} size={13} />
        ) : (
          <Landmark size={11} strokeWidth={2.25} />
        )}
      </span>
      {!txn.groupLink && <span className="sr-only">{t("fromBank")}</span>}
    </span>
  );
}

/** Phone rows: only the share, so the merchant keeps its width. The group is
 * named when the member has several and the badge alone can't say which. */
export function GroupShareInline({ link }: { link: TransactionGroupLink }) {
  const percent = useSharePercent();
  const shareLabel = useShareLabel();
  const several = useStore((s) => s.groupList.length > 1);
  const label = shareLabel(link);
  if (several)
    return (
      <span data-group-share="" className="inline-block max-w-[8rem] truncate align-bottom">
        {label}
      </span>
    );
  return (
    <span data-group-share="" title={label}>
      <span aria-hidden="true">{percent(link)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** The line under a merchant, ending with the group a share came from: "Date night ·
 * Maple House". A long group name is cut at a set width, and the note gives way before
 * it does. The share's percentage is in the tooltip and the editor. */
export function RowNote({
  txn,
  note,
  className,
}: {
  txn: Transaction;
  note?: string;
  className: string;
}) {
  const t = useTranslations("groupPersonal");
  const shareLabel = useShareLabel();
  const link = txn.groupLink;
  if (!note && !link) return null;
  return (
    <span className={`flex min-w-0 ${className}`}>
      {note && (
        <span className="min-w-0 truncate" title={note}>
          {note}
        </span>
      )}
      {link && (
        <>
          {note && <span className="flex-none whitespace-pre"> · </span>}
          <span
            data-group-name=""
            title={shareLabel(link)}
            className={`max-w-[9rem] truncate ${note ? "flex-none" : ""}`}
          >
            {link.groupName ? splitGroupName(link.groupName).label : t("formerGroup")}
          </span>
        </>
      )}
    </span>
  );
}
