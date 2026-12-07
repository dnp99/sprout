"use client";

import { ReportDateControl } from "@/components/shared/ReportDateControl";
import { ReportPeriodControl } from "@/components/shared/ReportPeriodControl";
import type { TrendPeriod } from "@/lib/reports";

/** Trends owns one mode-aware toolbar in its report on both surfaces.
 * Mobile Budget owns its month picker beside the workspace navigation. */
export function GroupHeaderReportControls({
  tab,
  month,
  date,
  busy,
  goalPeriod,
  onGoalPeriodChange,
  onMonthChange,
  onDateChange,
}: {
  tab: string;
  month: string;
  date?: string;
  busy: boolean;
  goalPeriod: TrendPeriod;
  onGoalPeriodChange: (period: TrendPeriod) => void;
  onMonthChange: (month: string) => void;
  onDateChange: (date: string | undefined) => void;
}) {
  // Split has its own multi-period picker; this header must not reset its drafts.
  if (tab === "settlements" || tab === "trends") return null;
  const goals = tab === "goals";
  const planning = goals || tab === "budget";
  return (
    <div
      className={`${tab === "overview" ? "hidden lg:flex" : "flex"} ${planning ? "w-full flex-wrap" : "w-auto shrink-0 flex-nowrap"} items-center justify-end gap-2 lg:w-auto lg:gap-2.5`}
    >
      {goals && (
        <div className="w-full lg:hidden">
          <ReportPeriodControl
            period={goalPeriod}
            month={month}
            disabled={busy}
            onChange={(period, anchor) => {
              onGoalPeriodChange(period);
              onMonthChange(anchor);
            }}
          />
        </div>
      )}
      {tab !== "settings" && (
        <div className={tab === "overview" || planning ? "hidden space-y-1 lg:block" : "space-y-1"}>
          <ReportDateControl
            month={month}
            date={tab === "transactions" ? date : undefined}
            yearly={false}
            directMonthPick
            disabled={busy}
            onMonthChange={onMonthChange}
            onSelect={(value, selectedDate) => {
              onMonthChange(value);
              if (tab === "transactions") onDateChange(selectedDate);
            }}
          />
        </div>
      )}
    </div>
  );
}
