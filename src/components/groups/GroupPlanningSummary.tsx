"use client";

import { useTranslations } from "next-intl";
import { MobileReportStat } from "@/components/shared/MobileReportStat";
import { formatMoney } from "@/lib/format";
import type { GroupSnapshot } from "@/lib/groups/dto";

/** Phone tiles above group Goals. They use saved ledger values, never unsaved form drafts. */
export function GroupPlanningSummary({ data }: { data: GroupSnapshot }) {
  const t = useTranslations("mobileReports");
  const goals = data.goals ?? [];
  const rows = [
    {
      label: t("saved"),
      value: formatMoney(goals.reduce((sum, goal) => sum + goal.savedCents, 0)),
    },
    {
      label: t("target"),
      value: formatMoney(goals.reduce((sum, goal) => sum + goal.targetCents, 0)),
    },
    { label: t("goals"), value: String(goals.length) },
    {
      label: t("reached"),
      value: String(
        goals.filter((goal) => goal.targetCents > 0 && goal.savedCents >= goal.targetCents).length,
      ),
    },
  ];
  return (
    <div className="mb-[11px] grid grid-cols-2 gap-2 lg:hidden">
      {rows.map((row) => (
        <MobileReportStat key={row.label} {...row} />
      ))}
    </div>
  );
}
