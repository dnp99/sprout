"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { GroupMember } from "@/lib/groups/dto";
import type { SplitBreakdown } from "@/lib/groups/split-breakdown";

export function GroupSplitBreakdown({
  breakdown,
  members,
  preview = false,
}: {
  breakdown: SplitBreakdown;
  members: GroupMember[];
  preview?: boolean;
}) {
  const t = useTranslations("groups");
  const fmt = useFormatters();
  const estimated = breakdown.kind === "estimated";
  const percent = new Intl.NumberFormat(fmt.locale, {
    style: "percent",
    maximumFractionDigits: 2,
  });

  return (
    <>
      <p className="text-label font-semibold text-ink">
        {t(preview ? "splitPreview" : estimated ? "splitEstimated" : "splitSaved")}
      </p>
      <ul className="mt-2 space-y-1.5 text-body">
        {breakdown.shares.map((share) => (
          <li key={share.memberId} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ink">
              {members.find((member) => member.id === share.memberId)?.name ?? t("member")}
              {estimated && (
                <span className="text-muted"> · {percent.format(share.weight / 10000)}</span>
              )}
            </span>
            <span className="shrink-0 whitespace-nowrap font-medium tabular-nums text-ink">
              {fmt.money(share.amountCents, { forceCents: true })}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
