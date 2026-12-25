"use client";

import { Info, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { GroupEmoji } from "@/components/ui/LedgerEmoji";
import { splitGroupName } from "@/lib/groups/group-name";
import { InfoTip } from "@/components/ui/InfoTip";
import { useSharePercent } from "@/components/ui/GroupShareMarks";
import { useFormatters } from "@/i18n/useFormatters";
import type { TransactionGroupLink } from "@/lib/group-personal/dto";

/** Plan 036: a group share's amount and date in the Personal edit form. They
 * mirror the group record, so they are shown read-only here (the editable
 * amount, type and date fields are not rendered) with an info tip saying where
 * to change them. Category, merchant and note stay editable; Delete removes
 * only this Personal copy. */
export function GroupLinkPanel({
  link,
  amountCents,
  occurredAt,
}: {
  link: TransactionGroupLink;
  /** The copy's signed amount: the member's share less any refund share. */
  amountCents: number;
  occurredAt: string;
}) {
  const t = useTranslations("groupPersonal");
  const fmt = useFormatters();
  const percent = useSharePercent();
  const group = link.groupName ? splitGroupName(link.groupName).label : t("formerGroup");
  const { basis } = link;
  const row = (label: string, value: string) => (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums text-ink">{value}</dd>
    </div>
  );
  return (
    <section data-group-link="" className="rounded-[14px] border border-edge bg-card p-3 text-sm">
      <div className="flex items-center gap-2">
        <GroupEmoji name={link.groupName} />
        <h3 className="min-w-0 flex-1 truncate font-semibold text-ink">
          {t("fromGroup", { group })}
        </h3>
        <InfoTip
          label={t("lockedInfo", { group })}
          icon={<Info size={16} strokeWidth={2} aria-hidden />}
        />
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <span className="text-label text-muted">{t("yourShare", { percent: percent(link) })}</span>
        <span className="flex items-center gap-1.5 text-xl font-bold tabular-nums text-ink">
          <Lock size={14} strokeWidth={2} aria-hidden className="text-muted" />
          {fmt.money(amountCents, { signed: true })}
        </span>
      </div>
      <dl className="mt-2 grid gap-1 border-t border-edge pt-2 text-xs">
        {row(t("date"), fmt.txnSearchDate(occurredAt))}
        {row(t("fullAmount"), fmt.money(basis.totalCents))}
        {basis.refundShareCents > 0 &&
          row(t("refunds"), fmt.money(-basis.refundShareCents, { signed: true }))}
      </dl>
      <p className="mt-2 text-meta text-muted">{t("lockedHint")}</p>
    </section>
  );
}
