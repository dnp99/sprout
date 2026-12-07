# Group mobile report periods

Group mobile Trends (Cash flow and Spending) and Goals use
`ReportPeriodControl`. The controls share geometry and use each appearance’s
semantic palette.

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
Existing desktop Budget month controls and mobile Goals date controls stay in
their respective places.

Goals keeps its cards and current progress values. The chosen range filters
goals by target month; undated goals stay visible. The displayed note makes clear
that saved amounts are current balances, not contributions made during the range.
There is no historical goal balance/contribution series in the current schema;
reporting those figures would require a separate data-model and migration slice.

Regression coverage lives in `ReportPeriodControl.test.tsx`,
`useCashFlow.test.tsx`, and the existing cash-flow and
report domain suites. No schema migration or financial write is introduced.
