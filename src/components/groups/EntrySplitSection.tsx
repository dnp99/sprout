"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { SplitBreakdown } from "@/lib/groups/split-breakdown";
import { GroupSplitBreakdown } from "./GroupSplitBreakdown";
import { SplitValuesEditor } from "./SplitValuesEditor";
import type { useCustomSplit } from "./useCustomSplit";

/** Shows how this record will be split, and lets any member override it here
 * without touching the category rule. The editor stays collapsed behind a summary,
 * except while a split needs fixing: its repair controls must not be hidden. */
export function EntrySplitSection({
  data,
  custom,
  preview,
  amountCents,
  ready,
  disabled,
}: {
  data: GroupSnapshot;
  custom: ReturnType<typeof useCustomSplit>;
  preview: SplitBreakdown | null;
  amountCents: number;
  /** An amount and category are chosen, so there is something to override. */
  ready: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("groups");
  const [open, setOpen] = useState(false);
  const editable = !!custom.value || (custom.available && ready);
  if (!preview && !editable) return null;
  const action = (label: string, onClick: () => void) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="-my-2 flex min-h-11 shrink-0 items-center rounded-[8px] px-2 text-label font-semibold text-primary hover:bg-track disabled:opacity-50"
    >
      {label}
    </button>
  );
  return (
    <section data-entry-split="" className="rounded-[14px] border border-edge bg-card p-3">
      {custom.value && (open || custom.issue) ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-label font-semibold text-ink">{t("customSplit")}</h3>
            <div className="flex">
              {action(t("customSplitReset"), () => {
                custom.change(null);
                setOpen(false);
              })}
              {!custom.issue && action(t("customSplitDone"), () => setOpen(false))}
            </div>
          </div>
          <SplitValuesEditor
            split={custom.value}
            issue={custom.issue || null}
            members={custom.members}
            selfId={data.group.memberId}
            amountCents={amountCents}
            disabled={disabled}
            onChange={custom.change}
          />
        </>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {preview ? (
              <GroupSplitBreakdown
                breakdown={preview}
                members={data.members}
                preview={preview.kind === "estimated"}
              />
            ) : (
              <p className="text-label font-semibold text-ink">{t("splitDraftPreview")}</p>
            )}
          </div>
          {editable &&
            action(t("customSplitEdit"), () => {
              if (!custom.value) custom.start(preview?.shares ?? []);
              setOpen(true);
            })}
        </div>
      )}
    </section>
  );
}
