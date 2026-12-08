# Group mobile report periods

Group mobile Trends uses `ReportPeriodControl` for Spending ranges. The
controls use each appearance’s semantic palette.

- Month selects a complete calendar month, never an individual day.
- 6 mo and 12 mo select a rolling window ending in the chosen month.
- YTD selects a year. The current year ends at the current calendar month;
  another year ends in December. All endpoints are inclusive whole months.
- Clicking the active segment reopens selection. Apply commits period and anchor
  together; Escape or outside dismissal leaves the report unchanged.

Group Spending uses the explicit anchor for every period. Cash flow uses the
same month keys for its chart, CSV, income/expense/net/savings summary and all
breakdowns. Selecting a cash-flow bar drills back to Month. Personal's existing
focused-month behavior remains unchanged. Payer/comparison analysis below the
Spending report retains its own labeled comparison controls.

## Mobile Budget month

Personal and Group Budget share `MobileBudgetControls`. The Budget / Goals
switch comes first, then the left-aligned month picker above the budget summary.
The picker opens directly to month choices and selects a whole month. Budget
loads and edits that month independently of the period selected in Trends.
Group waits for the selected month’s snapshot before showing its editing form.
Desktop Budget keeps its header month control.

Goals shows the full list and current progress for both ledgers on mobile and
desktop. Target dates remain part of each goal.

Regression coverage lives in `ReportPeriodControl.test.tsx`,
`useCashFlow.test.tsx`, and the existing cash-flow and
report domain suites. No schema migration or financial write is introduced.
