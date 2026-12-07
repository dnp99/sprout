"use client";

import { BudgetGoalsSwitch } from "./BudgetGoalsSwitch";
import { ReportDateControl } from "./ReportDateControl";

/** Choose the workspace first, then the whole month its budget edits apply to. */
export function MobileBudgetControls({
  active,
  month,
  onMonthChange,
  onSectionChange,
  disabled = false,
  nextDisabled = false,
}: {
  active: "budget" | "goals";
  month: string;
  onMonthChange: (month: string) => void;
  onSectionChange: (section: "budget" | "goals") => void;
  disabled?: boolean;
  nextDisabled?: boolean;
}) {
  return (
    <div>
      <BudgetGoalsSwitch active={active} disabled={disabled} onChange={onSectionChange} />
      {active === "budget" && (
        <div className="mobile-budget-month-row flex min-w-0 items-center">
          <ReportDateControl
            month={month}
            yearly={false}
            monthOnly
            disabled={disabled}
            nextDisabled={nextDisabled}
            onMonthChange={onMonthChange}
            onSelect={onMonthChange}
          />
        </div>
      )}
    </div>
  );
}
