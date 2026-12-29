# Overview dashboard

Personal and Group Overview use `OverviewDashboard`. The budget card comes first on
every screen. Wide layouts put Frequent spots to its right, then Calendar and
**Where it went** in the left column with Recent transactions on the right. Frequent spots
keeps that place when nothing qualifies: it says there are none and how a place gets listed.
Narrow layouts run Calendar, Recent transactions, Where it went, Frequent spots
and contextual actions. Recent stays next to the calendar because choosing a day
changes it. The DOM follows the same order for keyboard
navigation.

Personal and group Home may show a [daily note](home-notes.md) above the budget card. It appears
only while viewing the current month.

### A month with nothing recorded

One card (`QuietMonthCard`) replaces the cards that would each say there is nothing, in both
ledgers and at every size. It offers **Add transaction** and a way to the latest month with
records, up to today ([`quietMonth`](../src/lib/quiet-month.ts)). Its wording depends on whether
the month is past, current or still to come.

- The calendar always stays, because it is how phones change month.
- The budget card stays when that month has a budget, and Recent transactions when there are
  earlier records to list: neither is empty then, such as on the first of a month.
- It never shows while loading. An archived group gets no Add button, and a ledger without any
  records has no month to go to.

## What each card shows

Phones and desktop share the same cards in both ledgers:

- **Budget card:** `BudgetSpendingChart` draws the month's running spending total
  against the budget. It sits between the figures and the ring on wide cards and
  under them on narrow ones.
- **Group figures:** Your share, You paid and a **Split & settle** link share one
  line under the shared budget. Both amounts are for the month; the all-time
  balance stays in Split & settle, so their difference is never presented as money
  owed. **View budget** appears once.
- **Recent transactions:** `RecentRecordsCard` groups records under day headings
  ("Yesterday", "Friday, Dec 18"), five on phones and eight on desktop. Group rows
  say who paid. Choosing a calendar day narrows the list to it, with a way back.
- **Where it went:** the top four categories with icon, share and amount on one line.
- **Setup:** the checklist is one line naming the next step until it is opened
  (`ActivationChecklist`'s `compact`). Personal only.

Only three things differ, because a phone has no page header:

|                 | Phone                                                  | Desktop                            |
| --------------- | ------------------------------------------------------ | ---------------------------------- |
| Month           | named in the budget card, stepped in the calendar card | page header                        |
| Calendar title  | "Spent $51", with the period in the stepper            | "This week $51"                    |
| Add transaction | floating button                                        | labelled button in the page header |

`spendingLine` (`src/lib/spending-line.ts`) adds up each day with the same rules as
`monthTotals`: income and excluded rows are skipped and refunds reduce spending. The
line stops at today, or at the last record when one is dated later, so it always
ends on the Spent figure. It draws no pace line and no projection. Pointing at the
chart reads out a day; Trends has the full, keyboard-operable chart.

## Budget card

`BudgetOverview` is shared by both ledgers: **Spent** and **Budget** on the left,
and a ring (`BudgetRing`) on the right that starts full, empties as the budget is
spent and names what's **left**, so the arc always matches its figure. Budget and spending lead because many people never record
income.

- Over budget, the ring is full and red and shows how much is **over**. Its
  figure is whole dollars rounded against the reader, so it never promises more
  than is left.
- Tapping the ring opens `BudgetBreakdown`: budget − spent = left to the cent,
  then the change from last month. With income recorded it adds income − spent
  and the savings rate. The dialog is portaled so the phone's bottom bar and add
  button stay behind it, and carries the ledger context for theming.
- Income appears on the card only when the month has some, as one line.
- Without a budget there is no ring: the card shows what was spent and a button
  to set a budget.
- The card's own width (a container query), not the viewport, decides whether
  Spent and Budget sit side by side.

**No predictions.** Home reports what was spent and what is left. It does not
suggest a daily amount, warn about pace, or count down to payday: the owner found
those unhelpful, so do not add them back, including in new layouts.

**Group** adds two figures for the signed-in member at the foot of the budget card: **Your share
this month** and **You paid**. _Your share_ is
their split-adjusted cost: `memberMonthlyShareCents` (`split-breakdown.ts`) sums
each expense's share for `group.memberId` over `reportEntries`, using the saved
split where a record is settled and otherwise the inherited rule-based estimate,
so a 50%-split $200 expense counts as $100 even before a formal settle, and
refunds net it back down. _You paid_ is what they actually fronted as payer,
`summary.youPaidCents` from `monthlySummary` (full expense amount on records they
paid, less refunds routed back to them). Both read from the authorized snapshot
with no new request. In a single-member group the share equals what they paid.

Last month's comparison and the savings rate come from `overviewHeroMetrics`
(`src/lib/overview-hero-metrics.ts`): the ledger's authorized totals for this
month, and its transactions only for the previous month.

Cards have natural heights and share semantic surfaces, spacing and typography.
The existing sidebar, bottom tabs, account settings and entry composers remain.
Mobile Overview uses the title/badge/avatar header, replacing the earlier Home
greeting convention. Long names truncate or wrap without shrinking touch targets.

## Data and periods

`PersonalOverview` uses the shared Personal `viewMonthKey`, also consumed by
Transactions, Budget and Bills. New sessions start in the current month, matching
Group. The desktop header uses `PersonalOverviewPeriod` with the existing month
picker; mobile Overview changes month through its calendar, with no extra
snapshot picker, also matching Group. Its calendar reads/writes that same key. The current month
retains the authoritative API `summary`; other months reuse `monthTotals` and
that month's own limit, matching Budget
([Amounts by month](budget-tracking.md#amounts-by-month)). Choosing a month
does not clear explicit Transactions date filters or write independent Trends periods.

Personal's zero budget retains its existing unconfigured meaning.
`GroupOverview` consumes only its authorized `GroupSnapshot`: selected-month
spending/income, their existing net definition, and saved pool minus spending.
Group `budget.exists` distinguishes an unconfigured budget from a configured zero.

On phones the budget card names the period. Personal's header, calendar,
summary and spending preview stay synchronized. Its API budget summary remains
current-month; browsing other months derives scoped totals locally. Group calendar
navigation changes the Group month through the existing loader. Loading uses
skeleton/dash states, rather than showing stale summary values as a new month.
Existing shell error handling and authorization remain in force. There are no
new requests, financial definitions, migrations, or combined ledger stores.

Frequent spots ([`places.ts`](../src/lib/places.ts)) lists the three places visited
most in the month being viewed, which the card names under its title (`monthWindow`).
The current month counts up to today, so future-dated records are excluded and the
first days of a month usually have no frequent spots yet.

- A place appears from its **third visit**. A visit is a day with a purchase, so
  two receipts from one trip count once.
- Income, refunds, excluded moves and payments linked to a recurring bill are left
  out. A regular payment that is not set up as recurring still counts.
- Different spellings ("Farmboy", "Farm boy #12") are one place through
  [`merchantKey()`](category-rules.md#what-counts-as-history), shown under the
  latest spelling; stored names are unchanged.
- Each row shows the total, visits, average per visit and last visit. The visit
  count is bold, in full ink and at the name's size, because it is what ranks the
  place; the other two facts stay muted. All are past amounts. The average is rounded to whole dollars from $10 up.
- A row opens the exact records it counts. It does not filter Transactions by text,
  which would also catch other places and categories with the same word.
- With none, Home lists no places: a picture of three different days and a short, playful
  line explain the rule. Trends
  says it in text, with its period's own minimum.
- **See all** opens Trends at its [Frequent spots card](trends-reports.md#frequent-spots).

`groupTrendSource` supplies the complete non-voided Group history; missing complete
history shows loading, never a paginated total.

`SpendingPreview` reuses `buildOverviewInsights` and its refund/comparison engine
with an explicit month-end cutoff. It covers the full labeled month, including
future-dated records, matching the snapshot's full-month semantics. The top four
shares use the engine's positive-category denominator; net credits are explained
when present. The change from last month lives in the ring's breakdown. Data is never merged between ledgers.

## Calendar and recent records

`EverydayCalendar` opts into `dashboard` layout through Personal/Group wrappers.
The mode controls and day grid occupy one card; the record list occupies a
separate card. Week/Month selection, independent
month/week arrow actions and selected-day behavior retain their existing state and
timezone conventions. The two cards align at the top of independent columns and never stretch each
other. An optional `renderCards` callback passes both cards from the single
`EverydayCalendar` controller to `OverviewDashboard`; standalone calendar users
retain their existing layout. Calendar mode, selected day and agenda scope live
above responsive card composition and survive column changes. Dashboard mode removes the historical measured minimum record height;
other calendar consumers retain their existing presentation.

Recent mode lists records up to the end of the visible week/month (not only
those inside it), so a quiet start of the week still shows the month's latest. Picking a day selects
the daily list. Phones show at most five recent rows; desktop shows eight. Group rows include the actual payer label. Names and
metadata truncate; signed amounts wrap safely and positive cash uses semantic
green. The View all action stays available in either scope. Personal's action
clears unrelated advanced filters and supplies explicit inclusive month bounds
(including leap years); Group navigates through its existing selected-month route.
Edit actions and archived-group restrictions remain in the ledger adapters.

On phones the wrappers pass `phone`, which adds the period stepper. Week mode has one stepper: its arrows move by week and its label is
the week range, while tapping the label still opens the month/day picker
(`ReportDateControl`'s `weekStep`). Month mode steps by month as before. Entry
times are shown on the record's own screen, not in the list.

## Detailed analysis and navigation

Overview shows a short spending preview; the full comparison, filters and
category/payer lists live on the [Trends page](trends-reports.md).
See trends changes only the active page/route and preserves the selected
group. It does not synchronize or overwrite independent Trends period/filter
state.

## Responsive presentation and verification

`OverviewDashboard` observes available content width (including sidebar and
mobile max-width constraints). At 856px or more `OverviewCardLayout` renders two
flex stacks with 16px gaps in a `1.5fr / 1fr` split. The top row (budget, Frequent
spots) uses the same split so its edges line up, and its two cards share a height.
When Frequent spots is taller, the budget card's spending chart grows to fill it, so no blank
strip is left; the chart is never shorter than it is on its own.
The budget stays mounted when the columns change. The left stack (Calendar, Where
it went) is wider than the right (Recent) because it carries the
seven-column calendar — while still giving the calendar at least 420px. Below that width it
renders one stack in the actual mobile reading order. Exactly one copy of every
card is mounted; no CSS-only reading-order changes or duplicate interactive
layouts are used. Calendar and Recent never share a height-defining grid row.
Space beneath the shorter overall column remains natural, without gaps between
its cards. Money wraps within bounded cards. Existing card
radius and color tokens preserve Cozy/Elegant/Vibrant identities in both modes.
Bottom clearance derives from the floating record action's measured height on
phones and reserves desktop clearance, so final actions can scroll above it.
Ring transitions respect reduced motion; all action targets remain 44px.

Regression tests cover ledger isolation/group changes, missing budgets, period
ownership, full-month/refund preview totals, bounded category lists, independent
calendar cards, recent row limits, selected-date navigation and the retained
advanced report. Merchant totals and category amounts wrap within their cards,
including unusually large values and narrow localized layouts.

### Verification (November 2026)

- Full Vitest suite: 885 passed, 50 skipped. Lint, locale-key parity and production
  build/type checks passed.
- Local Chrome fixtures used the real dashboard components and production CSS,
  with fictional, isolated ledger data and mocked account/navigation services.
  106 layout cases covered Personal/Group, 320/375/390/430/768/1024/1440px,
  Cozy/Elegant/Vibrant light/dark, empty/loading/unconfigured/archived states,
  large amounts and narrow French layouts. No horizontal page/card overflow or
  final-action/floating-button clearance failure was found.
- Browser interaction checks at 390px and 1440px covered complete Month grids,
  selected dates and agenda synchronization, the five-row Recent limit, week
  navigation, group replacement and Transactions/Budget/Trends callbacks.
- These fixtures do not verify signed-in backend access, native-device keyboards
  or physical-device safe-area behavior. Existing permission/data tests remain
  responsible for authorization; no new data endpoints or permissions were added.

### Recent-activity and Personal period correction

Frequent spots now follows the month being viewed, never the newest imported transaction.
Regression tests cover stale-only ledgers, the month and 30-date boundaries and
future/invalid records. Personal's formerly read-only header period is now a
picker. Personal now shares its remembered month across ledger views, and mobile
uses only its calendar control, matching Group. Tests cover current/API versus
other-month totals, refunds/exclusions, calendar synchronization, and shared Personal month ownership and independent explicit filters/Trends state. The final full suite passed 909 tests (50
skipped), lint and production build/type checks passed. Chrome fixtures at 390px
and 1440px verified November-to-October selection, matching financial/calendar
values and picker opening without writes to other reporting filters. These are
isolated component fixtures, not signed-in backend or physical-device tests.

### Independent-column refinement

The approved [layout plan](../plans/completed/overview-independent-columns.md) replaces the
row-aligned Calendar/Recent and Budget/Frequent grids. `OverviewCardLayout` is
shared by both adapters, with an optional `CalendarCardLayout` callback passed
through their calendar wrappers. Other calendar consumers retain their existing
composition and controls; no financial or filtering logic changed.

Validation: lint/locale parity, standalone TypeScript, production build and the
full Vitest suite passed (911 tests, 50 skipped). Regression tests cover one-copy
rendering, mobile DOM order and calendar/date/agenda state across width changes.
A local Chrome fixture using real components and production CSS passed 224 cases
across both ledgers, eight widths (320–1440px), all three appearances/light-dark,
Week/Month modes and empty/few/many/large/loading datasets. Geometry checks covered
immediate 16px stacking gaps, balanced columns, stable calendar width, no card/page
overflow and floating-action clearance. Separate browser interactions retained
mode/date/scope across resizing, verified the preview's own-width layout and
existing Budget/Transactions/Trends callbacks, and replaced selected-group data.
Fixtures use fictional isolated data; signed-in backend, physical-device and
assistive-technology checks were not performed.

The shared [calendar spending presentation](calendar-spending.md) improves daily
amount visibility without changing calendar totals or the independent card stacks.

### Home redesign (December 2026)

Checked in a local browser with seed data. Desktop: Personal and Group at 1440px,
Personal at 1024px and 1180px (French). Phone: both ledgers at 375px and at 320px in
French. Group was seen in all three appearances, Personal in Vibrant and Elegant dark.
Not checked: a Group with a budget set, Safari and physical devices.
