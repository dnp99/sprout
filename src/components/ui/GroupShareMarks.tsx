"use client";

import { Users } from "lucide-react";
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

/**
 * A Personal row's category symbol, with a small "people" badge on its corner
 * when the row is the member's share of a group expense (plan 036). The badge
 * lets these rows be spotted while scrolling; GroupShareTag names the group.
 */
export function TxnSymbol({ txn, children }: { txn: Transaction; children: ReactNode }) {
  if (!txn.groupLink) return <>{children}</>;
  return (
    <span data-group-share-symbol="" className="relative inline-flex">
      {children}
      <span
        aria-hidden="true"
        className="group-share-badge absolute -bottom-[9px] -right-[5px] flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-onprimary ring-2 ring-[var(--card)]"
      >
        <Users size={9} strokeWidth={2.5} />
      </span>
    </span>
  );
}

/** Phone rows: only the share, so the merchant keeps its width. The group is
 * named when the member has several and the badge alone can't say which. */
export function GroupShareInline({ link }: { link: TransactionGroupLink }) {
  const t = useTranslations("groupPersonal");
  const percent = useSharePercent();
  const several = useStore((s) => s.groupList.length > 1);
  const label = t("shareTag", {
    group: link.groupName ?? t("formerGroup"),
    percent: percent(link),
  });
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
  const t = useTranslations("groupPersonal");
  const percent = useSharePercent();
  const link = txn.groupLink;
  if (!link) return null;
  const group = link.groupName ? splitGroupName(link.groupName).label : t("formerGroup");
  const label = t("shareTag", { group, percent: percent(link) });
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
