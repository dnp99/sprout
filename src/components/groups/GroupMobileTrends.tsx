"use client";

import type { ComponentProps } from "react";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { TrendPeriod } from "@/lib/reports";
import type { OverviewSpendingInsights } from "@/components/shared/OverviewSpendingInsights";
import { GroupDetailedSpendingInsights } from "./GroupDetailedSpendingInsights";
import { SpendingPeriodControls } from "@/components/shared/SpendingPeriodControls";
import { ReportDateControl } from "@/components/shared/ReportDateControl";
import { TrendsToolbar, type TrendsMode } from "@/components/shared/TrendsToolbar";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { GroupSpendingReport } from "./GroupSpendingReport";
import { GroupCashFlowReport } from "./GroupCashFlowReport";

export interface GroupTrendControls {
  view: TrendsMode;
  period: TrendPeriod;
  onViewChange: (view: TrendsMode) => void;
  onPeriodChange: (period: TrendPeriod) => void;
}

/** One responsive report tree preserves Group mode/filter state on resize.
 * Explicit data and callbacks never write to Personal report selections. */
export function GroupMobileTrends({
  data,
  source,
  controls,
}: {
  data: GroupSnapshot;
  source: NonNullable<ComponentProps<typeof OverviewSpendingInsights>["source"]>;
  controls: GroupTrendControls;
}) {
  const { view, period, onViewChange, onPeriodChange } = controls;
  return (
    <div className="group-trends space-y-4" data-workspace="group-trends">
      <TrendsToolbar
        mode={view}
        onModeChange={onViewChange}
        dateControls={
          view === "spending" ? (
            <SpendingPeriodControls
              month={source.month}
              period={period}
              onChange={(next, month) => {
                onPeriodChange(next);
                source.onMonthChange(month);
              }}
            />
          ) : (
            <ReportDateControl
              mobileSheet
              month={source.month}
              yearly={false}
              directMonthPick
              onMonthChange={source.onMonthChange}
              onSelect={source.onMonthChange}
            />
          )
        }
      />
      {source.loading ? (
        <SkeletonRows />
      ) : (
        <>
          <div hidden={view !== "cashflow"}>
            <GroupCashFlowReport
              transactions={source.transactions}
              recurring={data.recurring ?? []}
              scope={{
                categories: source.categories,
                month: source.month,
                onMonthChange: source.onMonthChange,
              }}
            />
          </div>
          <div hidden={view !== "spending"} className="space-y-4">
            <GroupSpendingReport
              key={`${period}:${source.month}`}
              transactions={source.transactions}
              period={period}
              month={source.month}
              onDrillMonth={(month) => {
                onPeriodChange("month");
                source.onMonthChange(month);
              }}
            />
            <GroupDetailedSpendingInsights source={source} />
          </div>
        </>
      )}
    </div>
  );
}
