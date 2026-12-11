"use client";

import type { ReactNode } from "react";
import { BudgetGoalsSwitch } from "./BudgetGoalsSwitch";
import { ReportDateControl } from "./ReportDateControl";

/** Choose the workspace first, then the whole month its budget edits apply to.
 *  Both tabs keep a control row above the switch (the month stepper for Budget,
 *  the goals action for Goals) so switching tabs never shifts them vertically. */
export function MobileBudgetControls({
  active,
  month,
  onMonthChange,
  onSectionChange,
  goalsAction,
  disabled = false,
  nextDisabled = false,
}: {
  active: "budget" | "goals";
  month: string;
  onMonthChange: (month: string) => void;
  onSectionChange: (section: "budget" | "goals") => void;
  /** Action shown above the switch on the Goals tab (e.g. a "New goal" button). */
  goalsAction?: ReactNode;
  disabled?: boolean;
  nextDisabled?: boolean;
}) {
  return (
    <div>
      {active === "budget" ? (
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
      ) : (
        <div className="mb-2.5 flex min-h-11 items-center justify-end">{goalsAction}</div>
      )}
      <BudgetGoalsSwitch active={active} disabled={disabled} onChange={onSectionChange} />
    </div>
  );
}
