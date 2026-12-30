# Trends

Trends is one page, shared by Personal and Groups on desktop, phone and PWA. It
answers three questions in order: how much, compared with what, and where it
went. There are no separate Cash flow and Spending modes.

## What is on the page

The cards stack in one column in this order on every screen, up to 1200px wide on
desktop, so each chart has the full width.

1. **Controls:** Month / 6 months / 12 months / Year to date (short names on
   phones), one date control, Filters and
   Export CSV. On desktop the date control sits beside the page title, as on
   Overview, Transactions and Budget, and the rest is in the row below. On phones
   the periods fill the first row, the date control and the Filters button share
   the second, and Export CSV sits inside the Filters sheet. Active filters show as
   removable chips below. See [Filters](#filters).
2. **Main card:** the total, its comparison, a Both / Spending / Income switch and the
   chart. Month draws a running line for the selected month and a dashed line
   for the comparison. Longer periods draw one bar per month; a bar
   opens nothing, because Month has its own date control. Pointing at a month, or tapping it, fades the others and lists beside it what
   the month is made of, largest first and everything else last, so nothing covers the bar. Spending bars are split by category in the ring's order and
   colours, whichever tab the list is on, with a legend and a dashed line at the
   average month. The average leaves out a month still running and any before the
   ledger's first record, and needs two finished months. With nothing recorded on
   either line the chart is left out. When neither the period nor the one it is
   compared with has records on this side, the card says so and the cards below it
   are left out.
   **Both** comes first and is what Trends opens on. It sets the two sides against each other, and the headline becomes the
   period's net, with income and spending on one line under it. "Where income went" shows income
   becoming its five largest parent categories, everything else and what was left
   over; on desktop it also shows the three largest income sources. Selecting a
   category with an arrow splits its strand into its subcategories and its own
   "(general)" part; one without an arrow opens its records.
   Strands use the ring's colours, a subcategory its category's, and gathered ones
   grey. "Left over" is outlined, because its green can match a category's.
   The five largest are drawn and any others share one "Other" strand. The split
   is animated unless the device asks for reduced motion.
   Percentages are of income, with one decimal under 10% as in the list, and spending that income did not cover is marked
   red. Longer periods add "Month by month" under it: income rises and spending
   hangs from one zero line, with each month's net running across them. Month
   has "Spending by day" there instead, the same line as on the Spending side. Both
   charts are always shown rather than switched between. Both is not offered, and Spending shows
   instead, when the period has no income or a category filter is on: there is
   then no net to report. The choice is remembered and returns once it applies.
3. **Figures under the total:** one line inside the main card, in the same place on
   every side. Both shows income and spending, and in Personal the
   percent saved. Otherwise Personal shows income (or
   spending on the Income side), net and percent saved; when the period has no
   income these give way to "No income recorded" and an Add income action that opens
   the entry form on Income, because a red net would only repeat the spending total.
   Groups add the signed-in member's share and what they paid. The line is hidden
   while a category, or in Groups any filter on the records, narrows the page, because it would no longer describe the same
   records.
4. **Where it went / Where it came from:** one list with amount, share and
   change. A light bar behind each row is its share of the total, never of the
   largest row, so it agrees with the ring. Pointing at a row, or
   reaching it by keyboard, fills its bar with the theme's primary colour and enlarges its three
   amounts; the change keeps its red or green (`.trends-row` in
   [`group-trends.css`](../src/app/group-trends.css)). Subcategories have no bar, so only their
   amounts grow, narrow rows grow them less so they never reach the name, and touching a row keeps the plain gray.
   The ring and the list mark each other: a slice pointed at or tapped highlights its row the same
   way, and a row pointed at with a mouse picks out its slice and shows its amount in the middle
   ([`useRingPick`](../src/components/trends/useRingPick.ts)).
   The other slices fade; in Mono, where a pale grey could still look fainter than a faded black, the
   picked slice also turns the primary colour (`--chart-slice-picked`).
   "Everything else" has no single
   row, so it marks none, nor do the rows inside it. Shares under 10% keep one decimal
   ([`share-label.ts`](../src/lib/share-label.ts)). Desktop sets change, amount and
   share in columns on one line; phones put share and change under the amount. Spending has a ring above the list: the six largest rows each get a
   slice, the rest share one, and the list is the legend, with the slice's colour
   on each row; desktop puts the two side by side. Selecting a slice opens its records, like its row; see [Taps](#taps). One row alone
   has no ring. It can be grouped by category, place, Fixed / Flexible and,
   in Groups, who paid. Income groups by source or place. Six rows show first;
   View all reveals the rest. A parent category shows its whole family's total, as
   in Budget, and its arrow lists the subcategories and the parent's own
   "(general)" part, which add up to it. Rows are told apart by category, not by
   name. The tabs sit beside the title where they fit; otherwise they fill the row below it. Places join different spellings of one merchant
   and show how many transactions they had.
5. **Frequent spots:** up to ten places for the same period and filters, on the
   Spending side only. See [below](#frequent-spots).

### Filters

The dialog sets the comparison, "Count up to", category and, in Groups, who paid.
The page then says what it is showing
([`TrendsFilterChips`](../src/components/trends/TrendsFilterChips.tsx)):

- Each active filter is a chip under the controls that removes only itself; two or
  more add Clear filters. Chips wrap, never scroll, and the row is absent without
  filters. A filter that changes nothing has no chip, such as last year on Year to
  date, which compares with last year already.
- A category names itself in the headline ("Dining out · Spent so far"), here and in
  full screen. A month counted up to a day reads "Spent by Dec 15".
- A category is a spending report, so the Both / Spending / Income switch is hidden
  until it is cleared, then returns to the side that was chosen before.
- The list's first tab becomes Subcategories: the category's subcategories and its own
  "(general)" part, with the ring, and the monthly bars layered to match. When only
  one of those has records it would repeat the total, so the tab is left out and the
  list opens on Places.
- Export CSV ([`trends-export.ts`](../src/lib/trends-export.ts)) holds only what the
  filters show: Month and Expenses for a category, which has no income or net.
  In the Filters dialog it uses the choices on screen, applied or not. A single month
  still exports the six months up to it.

### Full screen

Every chart has an expand button (`ExpandButton`) that opens it over the page, edge
to edge on phones. Closing it, with Back or Esc too, returns to the same place, period
and filters. Records open on top of it. The larger size shows more, not only bigger marks:

| Chart | Added in full screen |
| --- | --- |
| Where income went | Every category, subcategory and income source by name; phones list the sources above the chart |
| Month by month, and Spending or Income by month | A table of each month's amounts and the total |
| Spending or Income by day | Size only |
| Where it went ring | Twelve slices instead of six, and every row of the list |

The page and full screen draw the same component
([`TrendsChart`](../src/components/trends/TrendsChart.tsx)), so they always agree.

### Taps

Pointing at a month or a ring slice with a mouse shows its details. A finger cannot point, so its
first tap does that instead. A second tap on the same slice opens its records, as a click does on
desktop; on the same month it closes the details. A month with no money has nothing to show, so it does
not react. Tapping it, or anywhere else, puts the chart back. This
follows the pointer, not the screen size
([`useChartPick`](../src/components/trends/useChartPick.ts)). The daily line shows the day
under the pointer or finger in the same box
([`ChartDetails`](../src/components/trends/ChartDetails.tsx)), which on phones is only as wide as
the room beside it. Its date is also filled in on the axis below, and a usual date too close to it
steps aside.

The total, income/spending/net figures and every list row open the transactions
behind them in place. That list uses the page's own period and filters, so it
adds up to the number selected.

Opening a spending category also shows its last six months above its transactions,
whatever period the page is on: the month on screen in full colour, the others
lighter, a dashed line for the average, and the change against the earlier month.
A parent covers its whole family. The average leaves out a month that is still
running and any month before the ledger's first record. Until a second month has
money in it there is no history to show, so the bars are left out.

## One set of records

[`buildTrendsPage`](../src/lib/trends-page.ts) is a pure view-model in integer
cents. Every number on the page comes from its one filtered set of records, so
the headline, chart, list and drill-downs always agree.

- `excludeFromBudget` records never count. Refunds and reimbursements reduce
  spending and stay visible in their own category.
- The headline covers the complete window, including records dated later than
  today. Those are named separately ("Includes $40 dated after today."), and
  the label reads "Total spending" instead of "Spent so far".
- A category filter narrows spending only; income has no spending category. A
  parent category covers its subcategories.

## Comparisons

| Period | Compared with |
| --- | --- |
| Month | The previous month. Filters also offer the average of the previous six months, or the same month last year |
| 6 mo, 12 mo | The equal-length run before it, or the same months last year |
| YTD | The same months last year |

A month still in progress is compared **through the same day** of the earlier
month, never with a finished one. On its last day the whole earlier month
counts. Row changes use the same cut-off, so they add up to the headline's
change. When the earlier window has no records the page says so and shows no
change, rather than calling everything an increase.

**Count up to** (Month only) reports the month as it stood on a chosen day. It
lapses when another month is opened.

The page shows only what is recorded; it makes no month-end estimate.

## Frequent spots

The card uses the same rules as [Home's short list](overview-dashboard.md)
([`places.ts`](../src/lib/places.ts)): a visit is a day with a purchase, one place
per merchant however it is spelled, and no recurring bills, refunds or
future-dated records. Because of those exclusions a place's total here can be
lower than in the Places list, which covers every record.

The minimum grows with the period, about one visit every two months and never
below three (`minVisitsFor`), and the card states it:

| Period | Visits needed |
| --- | --- |
| Month | 3 |
| 6 mo | 3 |
| 12 mo | 6 |
| YTD | Half the months shown, rounded up, at least 3 |

Home always needs three visits. It counts the month being viewed while Trends counts the chosen period, so their
figures can differ. Home's **See all** opens Trends on Spending and scrolls to this
card ([`spots-reveal.ts`](../src/components/overview/spots-reveal.ts)). It
follows Where it went.

## Dates

6 mo and 12 mo end in the chosen month; their arrows move one month. YTD runs
from January to the chosen month. Trends dates never move the ledger month used
by Transactions, Budget or the calendar.

- **Personal** opens on Month, at the latest month with data. The selection is
  `trendPeriod`, `trendMonthKey` and `trendSide` in the store.
- **Groups** open on Month, at the current month. The group workspace holds the
  selection, and it resets when another group is opened.

## Export

Export CSV contains Month / Income / Expenses / Net for the months shown,
through [`cashFlowCsv`](../src/lib/cash-flow.ts). It is created in the browser.

## Where the code is

| Area | Files |
| --- | --- |
| Figures | [`trends-page.ts`](../src/lib/trends-page.ts), a category's months in [`trends-history.ts`](../src/lib/trends-history.ts), the layered bars and the average in [`spending-bars.ts`](../src/lib/spending-bars.ts), the money flow in [`money-flow.ts`](../src/lib/money-flow.ts), with periods from [`reports.ts`](../src/lib/reports.ts) and the CSV from [`cash-flow.ts`](../src/lib/cash-flow.ts) |
| Page | [`src/components/trends/`](../src/components/trends/TrendsPage.tsx) |
| Ledger wrappers | [`PersonalTrends`](../src/components/trends/PersonalTrends.tsx), [`GroupTrends`](../src/components/groups/GroupTrends.tsx) |
| Wording | `trendsPage` in all four message catalogs |

The line chart is a single keyboard slider (arrow keys, Home, End) whose legend
is the readout. Monthly bars are buttons named with their month and amount.
Category colours in the ring, list rows and monthly bars use `--chart-slice-1` …
`-6`. Each appearance has its own calm set for light and dark, led by its main
colour: Elegant in [`elegant-palette.css`](../src/app/elegant-palette.css), Cozy in
[`cozy-palette.css`](../src/app/cozy-palette.css) and Vibrant in
[`vibrant-theme.css`](../src/app/vibrant-theme.css). Each colour has 3:1 contrast
with its theme's ordinary card, and the order keeps neighbours apart, also for
colour-blind readers, so check both again before changing one.
Full screen repeats the six, lighter, for the next six rows.
Chart ink uses the theme's own tokens, and both ledgers and all three
appearances share the same layout.
