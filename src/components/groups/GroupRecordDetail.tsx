"use client";
import { useTranslations } from "next-intl";
import { RecordedTime } from "@/components/shared/RecordedTime";
import { useFormatters } from "@/i18n/useFormatters";
import { groupCategoryLabel } from "@/lib/groups/category-tree";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { groupIncomeSourceName } from "@/lib/groups/income-source-label";
import { transactionSplitBreakdown } from "@/lib/groups/split-breakdown";
import { GroupSplitBreakdown } from "./GroupSplitBreakdown";
import { SplitBadge } from "./SplitBadge";
import { buttonClass, dangerClass, primaryClass } from "./ui";

/** Everything a group recorded about one transaction, and what can be done with it. */
export function GroupRecordDetail({
  entry,
  data,
  onEdit,
  onRefund,
  onDelete,
}: {
  entry: GroupEntry;
  data: GroupSnapshot;
  onEdit: () => void;
  onRefund: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("groups"),
    txns = useTranslations("txns"),
    fmt = useFormatters();
  const breakdown = transactionSplitBreakdown(data, entry);
  const member = (id: string | null) =>
    data.members.find((m) => m.id === id)?.name ?? t("sharedFunds");
  return (
    <div className="space-y-4 text-[13px]">
      <p className="text-2xl font-bold tabular-nums">
        {fmt.money(entry.amountCents, { signed: true })}
      </p>
      <p>
        {t(entry.kind)} · {fmt.txnSearchDate(`${entry.occurredOn}T12:00:00Z`)}
      </p>
      <p>
        {entry.kind === "income"
          ? (groupIncomeSourceName(data, entry) ?? txns("unassignedIncome"))
          : groupCategoryLabel(data.categories, entry.categoryId) || t("uncategorized")}
      </p>
      <p>
        {t("paidBy")} · {member(entry.payerId)}
      </p>
      {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
      <p className="text-muted">
        {t("recordedBy")} · {member(entry.authorId)}
        <RecordedTime value={entry.createdAt} />
      </p>
      {entry.updatedAt && entry.version > 0 && (
        <p className="text-muted">
          {t("lastEdited")} · {new Date(entry.updatedAt).toLocaleString(fmt.locale)}
        </p>
      )}
      {breakdown && (
        <section className="border-t border-edge pt-3">
          <GroupSplitBreakdown breakdown={breakdown} members={data.members} />
          <SplitBadge entry={entry} />
        </section>
      )}
      {!data.group.archivedAt && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`action-button ${primaryClass}`} onClick={onEdit}>
            {t("edit")}
          </button>
          {entry.kind === "expense" && (
            <button type="button" className={`action-button ${buttonClass}`} onClick={onRefund}>
              {t("refund")}
            </button>
          )}
          <button
            type="button"
            data-destructive-action=""
            className={`action-button ${dangerClass}`}
            onClick={onDelete}
          >
            {txns("delete")}
          </button>
        </div>
      )}
    </div>
  );
}
