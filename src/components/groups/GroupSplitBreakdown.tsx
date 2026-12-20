"use client";

import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { useFormatters } from "@/i18n/useFormatters";
import { CustomSplitTag } from "./CustomSplitTag";
import type { GroupMember } from "@/lib/groups/dto";
import type { SplitBreakdown } from "@/lib/groups/split-breakdown";

export function GroupSplitBreakdown({
  breakdown,
  members,
  preview = false,
  compactFor,
}: {
  breakdown: SplitBreakdown;
  members: GroupMember[];
  preview?: boolean;
  compactFor?: string;
}) {
  const t = useTranslations("groups");
  const fmt = useFormatters();
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const estimated = breakdown.kind === "estimated";
  const shares = compactFor
    ? [...breakdown.shares].sort(
        (a, b) => Number(b.memberId === compactFor) - Number(a.memberId === compactFor),
      )
    : breakdown.shares;
  const percent = new Intl.NumberFormat(fmt.locale, {
    style: "percent",
    maximumFractionDigits: 2,
  });

  // Custom splits weigh by cents or parts, so percentages are relative to the total.
  const totalWeight = shares.reduce((sum, share) => sum + share.weight, 0);

  return (
    <div
      className={compactFor ? "split-share-compact" : undefined}
      data-expanded={compactFor ? expanded : undefined}
    >
      <p className="text-label font-semibold text-ink">
        <span className={compactFor ? "split-share-label-full" : undefined}>
          {t(preview ? "splitDraftPreview" : estimated ? "splitEstimated" : "splitSaved")}
        </span>
        {compactFor && (
          <span className="split-share-label-short text-muted">
            {t(estimated ? "splitEstimatedShort" : "splitSavedShort")}
          </span>
        )}
        {breakdown.custom && (
          <>
            {" "}
            <CustomSplitTag />
          </>
        )}
      </p>
      {!shares.length && <p className="mt-1 text-meta text-muted">{t("splitNoMemberShares")}</p>}
      <ul id={id} className={`mt-2 text-body ${compactFor ? "split-share-grid" : "space-y-1.5"}`}>
        {shares.map((share) => (
          <li key={share.memberId} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ink">
              {members.find((member) => member.id === share.memberId)?.name ?? t("member")}
              {estimated && (
                <span className="text-muted">
                  {" "}
                  · {percent.format(totalWeight ? share.weight / totalWeight : 0)}
                </span>
              )}
            </span>
            <span className="shrink-0 whitespace-nowrap font-medium tabular-nums text-ink">
              {fmt.money(share.amountCents, { forceCents: true })}
            </span>
          </li>
        ))}
      </ul>
      {compactFor && shares.length > 2 && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          data-three-shares={shares.length === 3}
          onClick={() => setExpanded(!expanded)}
          className="split-share-toggle flex min-h-11 items-center gap-1.5 rounded-[8px] px-2 text-label font-medium text-primary hover:bg-track"
        >
          {expanded ? (
            t("splitShowFewer")
          ) : (
            <>
              <span className="split-share-more-compact">
                {t("splitMoreShares", { count: shares.length - 2 })}
              </span>
              <span className="split-share-more-wide">
                {t("splitMoreShares", { count: shares.length - 3 })}
              </span>
            </>
          )}
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={expanded ? "rotate-180" : ""}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
}
