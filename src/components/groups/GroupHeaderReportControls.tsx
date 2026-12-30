"use client";

import { ReportDateControl } from "@/components/shared/ReportDateControl";

/** Trends owns its dates and places them in the header itself on desktop.
 * Mobile Budget owns its month picker beside the workspace navigation. */
export function GroupHeaderReportControls({
  tab,
  month,
  date,
  busy,
  onMonthChange,
  onDateChange,
}: {
  tab: string;
  month: string;
  date?: string;
  busy: boolean;
  onMonthChange: (month: string) => void;
  onDateChange: (date: string | undefined) => void;
}) {
  // Split has its own multi-period picker; this header must not reset its drafts.
  // Import has no month scope (matches the personal Import header).
  if (tab === "settlements" || tab === "trends" || tab === "goals" || tab === "import") return null;
  const budget = tab === "budget";
  return (
    <div
      className={`${tab === "overview" ? "hidden lg:flex" : "flex"} ${budget ? "w-full flex-wrap" : "w-auto shrink-0 flex-nowrap"} items-center justify-end gap-2 lg:w-auto lg:gap-2.5`}
    >
      {tab !== "settings" && (
        <div className={tab === "overview" || budget ? "hidden space-y-1 lg:block" : "space-y-1"}>
          <ReportDateControl
            month={month}
            date={tab === "transactions" ? date : undefined}
            yearly={false}
            directMonthPick
            tightMonth={tab === "transactions"}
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
