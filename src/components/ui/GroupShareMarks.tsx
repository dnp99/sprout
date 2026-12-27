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

/** "Maple House · 40%". The group's emoji is left out: a badge or tag shows it. */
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
 * spotted while scrolling; GroupShareTag names the group, and the editor names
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

/** Group name and share, shown beside the merchant on a linked desktop row. */
export function GroupShareTag({ txn }: { txn: Transaction }) {
  const shareLabel = useShareLabel();
  const link = txn.groupLink;
  if (!link) return null;
  const label = shareLabel(link);
  return (
    <span
      data-group-tag=""
      title={label}
      className="inline-flex min-w-0 max-w-[11rem] flex-none items-center gap-1 rounded-full bg-primary-soft px-1.5 py-px text-[10.5px] font-medium text-primary"
    >
      <GroupEmoji name={link.groupName} size={12} />
      <span className="truncate">{label}</span>
    </span>
  );
}
