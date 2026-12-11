"use client";

import type { TrendPeriod } from "@/lib/reports";
import { useStore } from "@/state/store";
import { latestMonthKey } from "@/lib/trends";
import { ReportDateControl } from "./ReportDateControl";
import { ReportPeriodControl } from "./ReportPeriodControl";

/** Both ledgers use explicit month navigation alongside the Spending periods. */
export function SpendingPeriodControls({
  month,
  period,
  onChange,
}: {
  month: string;
  period: TrendPeriod;
  onChange: (period: TrendPeriod, month: string) => void;
}) {
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
      {period === "month" && (
        <ReportDateControl
          mobileSheet
          monthOnly
          fullWidth
          month={month}
          yearly={false}
          onMonthChange={(value) => onChange("month", value)}
          onSelect={(value) => onChange("month", value)}
        />
      )}
      <div className="w-full lg:w-auto">
        <ReportPeriodControl
          mobileSheet
          separateMonth
          period={period}
          month={month}
          onChange={onChange}
        />
      </div>
    </div>
  );
}

/** A Personal report anchor belongs to Trends and never changes the ledger month. */
export function PersonalSpendingPeriodControls() {
  const period = useStore((s) => s.trendPeriod);
  const month = useStore((s) => s.trendMonthKey || latestMonthKey(s.transactions));
  const set = useStore((s) => s.set);
  return (
    <SpendingPeriodControls
      month={month}
      period={period}
      onChange={(trendPeriod, trendMonthKey) => set({ trendPeriod, trendMonthKey })}
    />
  );
}
