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
      {active === "budget" && (
        <div className="mobile-budget-month-row mb-2.5 flex min-w-0 items-center">
          <ReportDateControl
            month={month}
            yearly={false}
            monthOnly
            fullWidth
            disabled={disabled}
            nextDisabled={nextDisabled}
            onMonthChange={onMonthChange}
            onSelect={onMonthChange}
          />
        </div>
      )}
      <BudgetGoalsSwitch active={active} disabled={disabled} onChange={onSectionChange} />
    </div>
  );
}
