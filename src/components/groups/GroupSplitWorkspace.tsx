"use client";
import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { formatMoney } from "@/lib/format";
import { monthRange, type SplitRange } from "@/lib/groups/split-range";
import { splitRecordStatus } from "@/lib/groups/split-workspace";
import type { GroupSnapshot, GroupOperationRunner } from "./settlement-types";
import { GroupSplitSettings } from "./GroupSplitSettings";
import { SplitPeriodFields, SplitPeriodPicker } from "./SplitPeriodPicker";
import { SplitRecordsToolbar } from "./SplitRecordsToolbar";
import { SplitRecordRow } from "./SplitRecordRow";
import { SplitPreviewDialog } from "./SplitPreviewDialog";
import { useSplitFilters } from "./useSplitFilters";
import { useSplitWorkspace } from "./useSplitWorkspace";
import { useSettlementDirty } from "./useSettlementDirty";
import { Panel, primaryClass, buttonClass } from "./ui";

/** One period owner and persistent draft model serve both responsive layouts. */
export function GroupSplitWorkspace({
  data,
  month,
  run,
  busy,
  attention = false,
  onReturn,
  onDirtyChange,
  onRulesDirtyChange,
}: {
  data: GroupSnapshot;
  month: string;
  run: GroupOperationRunner;
  busy: boolean;
  attention?: boolean;
  onReturn?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRulesDirtyChange?: (dirty: boolean) => void;
}) {
  const t = useTranslations("groups");
  const tx = useTranslations("txns");
  const locale = useStore((s) => s.locale);
  const [ranges, setRanges] = useState<SplitRange[]>([monthRange(month)]);
  const { filter, query, payer, category, setFilter, setQuery, setPayer, setCategory, clear } =
    useSplitFilters(attention);
  const rulesRef = useRef<HTMLDetailsElement>(null);
  const periodRef = useRef<HTMLDivElement>(null);
  const recordsRef = useRef<HTMLDivElement>(null);
  const model = useSplitWorkspace(data, ranges, attention, run);
  useSettlementDirty(model.dirty, onDirtyChange);
  const entries = data.reportEntries ?? data.entries;
  const months = [...new Set([month, ...entries.map((e) => e.occurredOn.slice(0, 7))])]
    .sort()
    .reverse();
  const periodProps = { month, months, ranges, onChange: setRanges, disabled: busy };
  const bulkDisabled = busy || !!data.group.archivedAt;
  const visible = model.rows.filter(
    (e) =>
      (filter === "all" || splitRecordStatus(e) === filter) &&
      (!payer || e.payerId === payer) &&
      (!category || e.categoryId === category) &&
      `${e.merchant} ${e.note}`
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)),
  );
  const hiddenIncluded = model.included.filter((e) => !visible.some((r) => r.id === e.id)).length;
  const showRules = () => {
    if (rulesRef.current) {
      rulesRef.current.open = true;
      rulesRef.current.scrollIntoView?.({ block: "center" });
    }
  };
  const revealInlinePeriod = () => {
    const panel = periodRef.current;
    if (!panel?.getClientRects().length) return false;
    panel
      .querySelector<HTMLElement>("button:not([disabled]), select:not([hidden]):not([disabled])")
      ?.focus();
    return true;
  };
  const blocker = model.needsRules
    ? t("splitRulesRequired")
    : !model.validRanges
      ? t("splitChoosePeriod")
      : model.unresolved.length
        ? t("splitReviewRequired")
        : model.blockers.length
          ? t("splitBlocked", {
              name: model.blockers[0].entry.merchant || t(model.blockers[0].entry.kind),
              message: model.blockers[0].formerMember
                ? t("customSplitIssue_formerMember")
                : model.blockers[0].message,
            })
          : "";
  return (
    <div className="split-workspace">
      <div ref={recordsRef} className="split-main min-w-0">
        <Panel>
          {attention && <p className="mb-1 text-meta text-muted">{t("splitAttentionScope")}</p>}
          <h2 className="mb-2 text-body font-bold">
            {t("splitRecords", { count: model.rows.length })}
          </h2>
          <SplitRecordsToolbar
            period={
              attention ? (
                <button
                  type="button"
                  className={buttonClass}
                  onClick={onReturn}
                  title={t("splitAttentionHint")}
                >
                  {t("splitReturnPeriod")}
                </button>
              ) : (
                <SplitPeriodPicker {...periodProps} onRevealInline={revealInlinePeriod} />
              )
            }
            members={data.members}
            categories={data.categories}
            query={query}
            payer={payer}
            category={category}
            onSearch={setQuery}
            onPayer={setPayer}
            onCategory={setCategory}
            onBulk={(decision) => model.choose(visible, decision)}
            bulkDisabled={bulkDisabled || !visible.length}
          />
          {!!model.extra && (
            <p className="mt-2 text-meta text-muted">
              {t("splitExtraRecords", { count: model.extra })}
            </p>
          )}
          <SegmentedControl
            className="mt-3 max-w-full"
            size="compact"
            label={t("splitRecordFilters")}
            value={filter}
            onChange={setFilter}
            options={["all", "new", "changed", "calculated", "kept"].map((value) => ({
              value,
              label: t(`splitFilter_${value}`, {
                count:
                  value === "all"
                    ? model.rows.length
                    : model.rows.filter((e) => splitRecordStatus(e) === value).length,
              }),
            }))}
          />
          {!!visible.length && (
            <div
              role="table"
              aria-label={t("splitRecords", { count: model.rows.length })}
              className="split-record-table mt-3 rounded-[14px] border border-edge"
            >
              <div
                role="row"
                className="split-record-head split-record-grid text-label font-semibold text-muted"
              >
                <span role="columnheader" className="split-cell-include">
                  {t("splitIncludeColumn")}
                </span>
                <span role="columnheader" className="split-cell-expense">
                  {t("expense")}
                </span>
                <span role="columnheader" className="split-cell-date">
                  {t("date")}
                </span>
                <span role="columnheader" className="split-cell-payer">
                  {t("paidBy")}
                </span>
                <span role="columnheader" className="split-cell-shares">
                  {t("splitColumn")}
                </span>
                <span role="columnheader" className="split-cell-amount text-right">
                  {tx("colAmount")}
                </span>
              </div>
              <div role="rowgroup">
                {visible.map((e) => (
                  <SplitRecordRow
                    key={e.id}
                    entry={e}
                    data={data}
                    family={model.families.get(e.id)!}
                    decision={model.decision(e)}
                    projected={model.preview.get(e.id)}
                    onChange={(value) => model.choose([e], value)}
                    disabled={bulkDisabled}
                  />
                ))}
              </div>
            </div>
          )}
          {!visible.length && (
            <div className="py-6 text-body text-muted">
              <p>{t(model.rows.length ? "noEntries" : "splitNoEligible")}</p>
              <button
                type="button"
                className={`${buttonClass} mt-3`}
                onClick={
                  model.rows.length
                    ? clear
                    : attention
                      ? onReturn
                      : () =>
                          recordsRef.current
                            ?.closest(".split-workspace")
                            ?.querySelector<HTMLButtonElement>("[data-period-open]")
                            ?.click()
                }
              >
                {t(model.rows.length ? "splitClearFilters" : "splitChangePeriod")}
              </button>
            </div>
          )}
          <div
            data-mobile-bottom-action
            className="split-review-bar mt-3 rounded-[14px] border border-edge bg-card p-3"
          >
            <div className="split-review-summary">
              <p role="status" aria-live="polite" className="text-meta text-muted">
                {t("splitPreviewCounts", {
                  count: model.included.length,
                  kept: model.kept.length,
                  skipped: model.skipped.length,
                })}
                {hiddenIncluded > 0
                  ? ` · ${t("splitHiddenSelection", { count: hiddenIncluded })}`
                  : ""}
              </p>
              {!!model.included.length && (
                <p className="mt-0.5 text-meta tabular-nums text-muted">
                  <span className="font-semibold text-ink">
                    {formatMoney(
                      -model.included.reduce((sum, entry) => sum + entry.amountCents, 0),
                      { locale },
                    )}
                  </span>
                  {" · "}
                  {t("splitNetSelected")}
                </p>
              )}
            </div>
            {(model.error || blocker) && (
              <p role="alert" className="break-words text-meta text-danger">
                {model.error || blocker}
              </p>
            )}
            {!!blocker && (
              <button
                type="button"
                className={buttonClass}
                onClick={
                  model.needsRules
                    ? showRules
                    : () => {
                        if (model.unresolved.length) {
                          clear();
                          setFilter("changed");
                        } else if (!model.validRanges)
                          recordsRef.current
                            ?.closest(".split-workspace")
                            ?.querySelector<HTMLButtonElement>("[data-period-open]")
                            ?.click();
                        else {
                          clear();
                        }
                        recordsRef.current?.scrollIntoView?.({ block: "start" });
                      }
                }
              >
                {t(
                  model.needsRules
                    ? "splitFixRules"
                    : model.unresolved.length
                      ? "splitReviewUpdates"
                      : !model.validRanges
                        ? "splitChangePeriod"
                        : "splitShowRecords",
                )}
              </button>
            )}
            <button
              type="button"
              className={`${primaryClass} split-review-action`}
              disabled={busy || !!data.group.archivedAt || !model.eligible}
              onClick={model.review}
            >
              {t("reviewSplit", { count: model.included.length })}
            </button>
          </div>
        </Panel>
      </div>
      <aside className="split-support space-y-3">
        {!attention && (
          <div ref={periodRef} className="split-period-inline">
            <Panel tone="butter">
              <SplitPeriodFields {...periodProps} />
            </Panel>
          </div>
        )}
        <details ref={rulesRef} className="rounded-[14px] border border-edge bg-card p-4">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-body font-semibold">
            {t("splitRules")}
            <ChevronDown size={16} strokeWidth={2} aria-hidden />
          </summary>
          <GroupSplitSettings
            data={data}
            run={run}
            busy={busy}
            onDirtyChange={onRulesDirtyChange}
          />
        </details>
        <details className="mt-1 text-meta text-muted">
          <summary className="flex min-h-11 cursor-pointer items-center">
            {t("splitSelectionHelp")}
          </summary>
          <p className="mb-3">{t("splitSelectionHint")}</p>
        </details>
      </aside>
      {model.reviewing && (
        <SplitPreviewDialog
          data={data}
          preview={model.preview}
          nextBalance={model.nextBalance}
          count={model.included.length}
          kept={model.kept.length}
          skipped={model.skipped.length}
          extra={model.extra}
          error={model.error}
          busy={busy}
          onClose={model.closeReview}
          onApply={() => {
            if (!busy) void model.apply();
          }}
        />
      )}
    </div>
  );
}
