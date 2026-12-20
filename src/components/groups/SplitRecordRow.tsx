"use client";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { Checkbox } from "@/components/ui/Checkbox";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { savedSplit } from "@/lib/groups/split";
import { splitRecordStatus, type SplitDecision } from "@/lib/groups/split-workspace";
import { settlementRowBreakdown } from "@/lib/groups/split-breakdown";
import type { GroupEntry, GroupSnapshot, SplitSnapshot } from "@/lib/groups/dto";
import { GroupSplitBreakdown } from "./GroupSplitBreakdown";
import { SplitBadge } from "./SplitBadge";
import { recordName } from "@/lib/record-name";

/** Routine inclusion stays compact; changed debt needs the previous financial
 * context and an explicit choice before replacing a saved calculation. */
export function SplitRecordRow({
  entry,
  data,
  family,
  decision,
  projected,
  onChange,
  disabled,
}: {
  entry: GroupEntry;
  data: GroupSnapshot;
  family: GroupEntry[];
  decision: SplitDecision;
  projected?: SplitSnapshot;
  onChange: (value: SplitDecision) => void;
  disabled: boolean;
}) {
  const t = useTranslations("groups");
  const { money, txnSearchDate } = useFormatters();
  const category = (id: string | null) =>
    data.categories.find((c) => c.id === id)?.name ?? t("uncategorized");
  const payer = (id: string | null) =>
    data.members.find((m) => m.id === id)?.name ?? t(id ? "formerMember" : "sharedFunds");
  const saved = savedSplit(entry);
  const changed = saved && saved.review !== "current";
  const breakdown = settlementRowBreakdown(
    data,
    entry,
    family,
    decision === "include" ? projected : undefined,
  );
  return (
    <article
      role="row"
      data-split-record={entry.id}
      data-included={decision === "include"}
      className="split-record split-record-grid"
    >
      <div role="cell" className="split-cell-include">
        {!changed && (
          <Checkbox
            checked={decision === "include"}
            disabled={disabled}
            label={t("splitDecision", { name: entry.merchant || t(entry.kind) })}
            onChange={() => onChange(decision === "include" ? "exclude" : "include")}
            className="min-h-11 min-w-11 justify-center"
          />
        )}
      </div>
      <div role="cell" className="split-cell-expense min-w-0">
        <p className="flex items-center gap-2 text-body font-semibold">
          <SplitBadge entry={entry} />
          <span className="min-w-0 break-words">{recordName(entry.merchant || t(entry.kind))}</span>
        </p>
        <p className="mt-0.5 break-words text-meta text-muted">{category(entry.categoryId)}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-meta text-muted">
          <span className={saved?.review === "pending" ? "text-warning" : ""}>
            {t(`splitStatus_${splitRecordStatus(entry)}`)}
          </span>
          {decision === "exclude" && <span>{t(saved ? "splitKeepShort" : "splitSkipped")}</span>}
        </p>
      </div>
      <time
        role="cell"
        dateTime={entry.occurredOn}
        className="split-cell-date text-meta text-muted"
      >
        {txnSearchDate(`${entry.occurredOn}T12:00:00Z`)}
      </time>
      <div role="cell" className="split-cell-payer min-w-0 break-words text-meta text-muted">
        <span className="split-payer-wide">{payer(entry.payerId)}</span>
        <span className="split-payer-compact">
          {t("splitPaidBy", { name: payer(entry.payerId) })}
        </span>
      </div>
      <div role="cell" className="split-cell-shares min-w-0">
        {breakdown && (
          <GroupSplitBreakdown
            breakdown={breakdown}
            members={data.members}
            compactFor={data.group.memberId}
          />
        )}
        {changed && (
          <div className="mt-3 rounded-[10px] bg-track p-3">
            <p className="text-meta font-medium">
              {t("splitPrevious", {
                amount: money(saved.snapshot.amountCents),
                category: category(saved.snapshot.categoryId),
              })}
            </p>
            <p className="mt-1 text-meta text-muted">
              {saved.snapshot.occurredOn} ·{" "}
              {t("splitPaidBy", { name: payer(saved.snapshot.payerId) })}
            </p>
            <SegmentedControl
              className="mt-2 max-w-full"
              label={t("splitDecision", { name: entry.merchant || t(entry.kind) })}
              value={decision}
              onChange={onChange}
              disabled={disabled}
              size="compact"
              options={[
                { value: "include", label: t("splitIncludeShort") },
                { value: "exclude", label: t("splitKeepShort") },
              ]}
            />
          </div>
        )}
        {family.length > 1 && (
          <details className="mt-1">
            <summary className="flex min-h-11 cursor-pointer items-center text-meta font-medium text-primary">
              {t("splitFamilyLabel", { count: family.length })}
            </summary>
            <p className="mb-2 text-meta text-muted">{t("splitLinkedHint")}</p>
            <ul className="space-y-1 text-meta text-muted">
              {family.map((e) => (
                <li key={e.id}>
                  {e.occurredOn} · {recordName(e.merchant || t(e.kind))} · {money(e.amountCents)}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div
        role="cell"
        className={`split-cell-amount min-w-0 break-words text-right text-body font-semibold tabular-nums ${entry.kind === "refund" ? "text-green" : ""}`}
      >
        {money(entry.amountCents)}
      </div>
    </article>
  );
}
