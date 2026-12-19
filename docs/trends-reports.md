# Trends & reports

Trends has two modes, chosen by a top-of-view toggle (see
[Cash flow](#cash-flow-mode-toggle) below): **Cash flow** (default —
income vs. expenses vs. net) and **Spending**, the period-aggregate report
described first here.

The **Spending** report is a **period-aggregate** view (from the "Budget App"
claude.ai/design handoff), not a single-month view. The user picks a reporting
period and every panel rolls up that whole window.

## Periods

`TrendPeriod` (in [`../src/lib/reports.ts`](../src/lib/reports.ts)) — stored in
the app store as `trendPeriod` (default `"6m"`):

| Value   | Toggle label (web / mobile) | Window                                      |
| ------- | --------------------------- | ------------------------------------------- |
| `month` | This month / Month          | The anchor month only                       |
| `6m`    | Last 6 months / 6 mo        | Trailing 6 calendar months                  |
| `12m`   | Last 12 months / 12 mo      | Trailing 12 months                          |
| `ytd`   | Year to date / YTD          | January of the anchor's year → anchor month |

Personal Spending initially anchors to the latest month with data. On mobile
and desktop, Month exposes previous/next arrows and a month/year picker.
Rolling periods can choose an ending month, and YTD can choose a year. A
monthly chart bar opens that month. These controls set `trendPeriod` and
`trendMonthKey` independently of the Transactions dates and filters.

## The report

`buildTrendsReport(transactions, period, anchorKey?)` returns everything the view
renders — pure, colocated tests in `reports.test.ts`. Internal moves
(`excludeFromBudget`) are excluded so totals match the budget math.

- **Summary stats:** `incomeCents`, `spendingCents`, `netCents`, `txnCount` over
  the window, plus `rangeLabel` (e.g. "Feb–Jul 2026") and `periodLabel`.
- **`byCategory`:** expense per category with its share (`pct`) of window spend.
- **`topMovers`:** per-category spend delta vs the **previous equal-length**
  window (negative = spent less = green; positive = terracotta), labeled with
  the exact localized `previousRangeLabel` rather than a generic period name.
- **`frequentSpots`:** most-visited merchants in the window (ranked by visit
  count — unlike the Home habit widget, no min-span filter).
- **`chart`:** a monthly spending series with total + `changePct` vs the prior
  equal window. For the single `month` period the chart switches to **daily**
  spend within the selected month; `6m`, `12m`, and `YTD` stay **monthly**. The
  chart also returns the exact localized prior `comparisonLabel`, plus a shared
  rounded currency axis (`yTicks` and `axisMaxCents`). Web and mobile render
  those values through `SpendingBarChart`, which keeps day/month ticks in a
  separate x-axis row and shows visible y-axis labels and gridlines. Hovering
  or focusing a bar shows a `ChartTooltip` pill ("Day 6 · $102.18"); Group
  Trends reuses the identical tooltip (see `docs/group-trends.md`). A live
  single-month report compares month-to-date spend with the previous month
  through the same day, exposed as `comparisonThroughDay`, rather than comparing
  a partial month against a completed one. The chart header displays this
  percentage and comparison caption only for the single-month period; `6m`,
  `12m`, and `YTD` show the aggregate total without that secondary comparison.

## Cash flow (mode toggle)

Trends has two modes, chosen by a `Cash flow` ⇄ `Spending` toggle at the top of
the view (`trendView` in the store, default **`cashflow`**). "Spending" is the
period-aggregate report above; "Cash flow" is the income-vs-expenses view from
plan [012](../plans/completed/012-cash-flow-redesign.md).

Unlike the spending report, cash flow uses a **fixed trailing-6-month window**
(ending at the latest month with data) and does **not** share the period control.
A **focused-month stepper** (`‹ July 2026 ›`) replaces it in the desktop and
mobile Trends toolbars. It uses the same shared `MonthSelector` visual shell as every
other month control. Tapping a chart bar uses the shared `cashFlowMonthKey`.
The focused month drives the summary + breakdowns.

The numbers come from a pure view-model,
[`src/lib/cash-flow.ts`](../src/lib/cash-flow.ts) (colocated `cash-flow.test.ts`),
composed for the UI by the shared
[`useCashFlow`](../src/components/shared/useCashFlow.ts) hook so web + mobile render
identical figures. It reuses the same `excludeFromBudget` exclusion as everything
else, so cash flow ties out to the budget.

- **`monthlyCashFlow(txns, keys)`** → `{ key, label, incomeCents, expenseCents,
netCents }[]` — drives the chart (income up / expense down with a net line, or a
  two-line view; toggled `Bar` ⇄ `Line`, shared
  [`CashFlowChart`](../src/components/shared/CashFlowChart.tsx)).
- **`cashFlowSummary(month)`** → the four-up stat row: income, expenses, **total
  savings** (net, signed), **savings rate** (`net ÷ income`, whole-number %; `—`
  when income is 0). Goal contributions do **not** count as saved.
- **Breakdowns** for the selected month, each a share-of-total row list:
  - Income — `incomeByCategory` / `merchantBreakdown(…, true)` (`Category` |
    `Merchant`).
  - Expenses — `categoryBreakdown` / `merchantBreakdown(…, false)` / **`Group`**
    (`expenseByGroup`), where Group collapses spend into **Fixed vs Flexible**
    reusing 011's `isFixedCategory` classifier (recurring-backed + bills/rent
    fallback). Group is expense-only — income has no fixed/flexible sense.
- **`projectMonthPace(month, now)`** → a straight-line full-month **spend**
  estimate for the in-progress month (`actual × daysInMonth ÷ daysElapsed`),
  drawn as a dashed ghost on the current month's expense bar + a caption
  formatted as `Estimated month-end spending: $X · D/N days so far.` `null` for
  past months.
- **`cashFlowCsv` / `cashFlowCsvFilename`** → the `Export CSV` button downloads the
  6-month table (Month / Income / Expenses / Net) client-side via
  [`downloadTextFile`](../src/lib/download.ts) — no server round-trip.

## UI

Tapping a Spending summary tile or category row opens its contributing
transactions in place. The breakdown uses the same report window and
exclusions as the number, showing merchant, date, signed amount and any note.
Refunds and reimbursements reduce spending and remain visible in its details.
Both ledgers reuse the breakdown selection and dialog.

- Shared [`SpendingPeriodControls`](../src/components/shared/SpendingPeriodControls.tsx)
  supplies month navigation and the period picker on mobile and desktop.
- Web: [`views/Trends.tsx`](../src/components/web/views/Trends.tsx); the toggle
  lives in the shared Trends toolbar. Mobile:
  [`screens/Trends.tsx`](../src/components/mobile/screens/Trends.tsx), a pushed
  screen reached from Categories.
- The web report's lower grid is content-sized: By category stretches alongside
  the stacked Frequent spots and Top movers cards, and the page scrolls rather
  than clipping rows or allowing them to spill beyond a card border. The Trends
  view itself is also content-height driven so the app shell's bottom padding
  remains visible after the final cards at every viewport height.
