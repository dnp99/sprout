"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { AmountEntry } from "@/components/shared/AmountEntry";
import { Pill } from "@/components/ui/Pill";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useFormatters } from "@/i18n/useFormatters";
import { appendAmountKey } from "@/lib/amount-entry";
import { allocate } from "@/lib/groups/accounting";
import {
  convertCustomSplit,
  customWeights,
  MAX_SHARE_PARTS,
  sameCustomSplit,
  setCustomValue,
  splitFromWeights,
  type CustomSplitIssue,
} from "@/lib/groups/custom-split";
import type { CustomSplit, CustomSplitMethod, GroupMember } from "@/lib/groups/dto";
import { PercentageInput } from "./PercentageInput";
import { inputClass } from "./ui";

const QUICK_PICKS = [
  [50, 50],
  [30, 70],
  [70, 30],
  [100, 0],
  [0, 100],
];

/** One field per member in the chosen method. Presentational: the form owns the
 * split, and the shared rules decide what is valid and how cents are handed out. */
export function SplitValuesEditor({
  split,
  issue,
  members,
  selfId,
  amountCents,
  disabled,
  onChange,
}: {
  split: CustomSplit;
  issue: CustomSplitIssue | null;
  members: Pick<GroupMember, "id" | "name">[];
  selfId: string;
  amountCents: number;
  disabled: boolean;
  onChange: (split: CustomSplit) => void;
}) {
  const t = useTranslations("groups");
  const fmt = useFormatters();
  // Focusing a filled amount replaces it on the first digit, like selected text.
  const replaceNext = useRef(false);
  // Only current members can be given a value, even if the stored split is older.
  const current: CustomSplit = {
    ...split,
    values: members.map((m) => ({
      memberId: m.id,
      value: split.values.find((v) => v.memberId === m.id)?.value ?? 0,
    })),
  };
  const total = current.values.reduce((n, v) => n + v.value, 0);
  const shares = amountCents > 0 && total > 0 ? allocate(amountCents, customWeights(current)) : [];
  const money = (cents: number) => fmt.money(cents, { forceCents: true });
  const percent = (points: number) =>
    new Intl.NumberFormat(fmt.locale, { style: "percent", maximumFractionDigits: 2 }).format(
      points / 10000,
    );
  const set = (memberId: string, value: number) =>
    onChange(setCustomValue(current, memberId, value, amountCents));
  const method = (next: CustomSplitMethod) =>
    onChange(convertCustomSplit(current, next, amountCents));
  const totalText =
    current.method === "percentage"
      ? t("customSplitPercentTotal", { value: percent(total) })
      : current.method === "amount"
        ? t("customSplitAmountTotal", { value: money(total), total: money(amountCents) })
        : t("customSplitSharesTotal", { count: total });

  return (
    <div className="mt-3 space-y-3">
      <SegmentedControl
        label={t("customSplitMethod")}
        value={current.method}
        onChange={method}
        disabled={disabled}
        options={(["percentage", "amount", "shares"] as const).map((value) => ({
          value,
          label: t(`customSplit_${value}`),
        }))}
      />
      {members.length === 2 && (
        <div role="group" aria-label={t("customSplitQuick")} className="flex flex-wrap gap-2">
          {QUICK_PICKS.map(([mine, theirs]) => {
            const pick = splitFromWeights(
              [
                { memberId: members[0].id, weight: mine },
                { memberId: members[1].id, weight: theirs },
              ],
              current.method,
              amountCents,
            );
            const whole = mine === 100 ? members[0] : theirs === 100 ? members[1] : null;
            return (
              <Pill
                key={mine}
                disabled={disabled}
                selected={total > 0 && sameCustomSplit(pick, current)}
                onClick={() => onChange(pick)}
              >
                {whole
                  ? whole.id === selfId
                    ? t("customSplitAllMe")
                    : t("customSplitAll", { name: whole.name })
                  : `${mine}/${theirs}`}
              </Pill>
            );
          })}
        </div>
      )}
      <ul className="space-y-2">
        {current.values.map(({ memberId, value }) => {
          const name = members.find((m) => m.id === memberId)!.name;
          const label = t("customSplitFor", { name });
          return (
            <li
              key={memberId}
              className="grid grid-cols-[minmax(0,1fr)_7.5rem_minmax(4.5rem,auto)] items-center gap-3 text-body"
            >
              <span className="min-w-0 break-words text-ink">{name}</span>
              {current.method === "amount" ? (
                <span className={`${inputClass} flex items-center py-0`}>
                  <AmountEntry
                    compact
                    autoFocus={false}
                    disabled={disabled}
                    label={label}
                    display={money(value)}
                    onFocus={() => {
                      replaceNext.current = true;
                    }}
                    onKey={(key) => {
                      const base = replaceNext.current ? 0 : value;
                      replaceNext.current = false;
                      set(memberId, appendAmountKey(base, key));
                    }}
                  />
                </span>
              ) : current.method === "percentage" ? (
                <PercentageInput
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  aria-label={label}
                  disabled={disabled}
                  value={value / 100}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => set(memberId, Number(e.target.value) * 100)}
                />
              ) : (
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={MAX_SHARE_PARTS}
                  step="1"
                  aria-label={label}
                  disabled={disabled}
                  value={value}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => set(memberId, Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              )}
              <span className="text-right font-medium tabular-nums text-ink">
                {money(shares.find((s) => s.memberId === memberId)?.amountCents ?? 0)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-right text-meta tabular-nums text-muted">{totalText}</p>
      {issue && (
        <p role="alert" className="text-meta text-danger">
          {t(`customSplitIssue_${issue}`)}
        </p>
      )}
      {issue === "amountMismatch" && amountCents > 0 && (
        <div className="flex flex-wrap gap-2">
          <Pill tone="attention" disabled={disabled} onClick={() => method("amount")}>
            {t("customSplitScale", { total: money(amountCents) })}
          </Pill>
          <Pill tone="attention" disabled={disabled} onClick={() => method("percentage")}>
            {t("customSplitToPercent")}
          </Pill>
        </div>
      )}
    </div>
  );
}
