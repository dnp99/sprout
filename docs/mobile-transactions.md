# Mobile Transactions

Personal and Group Transactions share a compact layout below the existing `lg`
boundary (1024px). `mobile-transactions.css` owns the scoped phone overrides;
desktop/tablet layouts at or above `lg` retain their existing chrome and tables.
Colors come from semantic theme variables across Vibrant, Cozy and Elegant,
including each light/dark variant. No accounting, API or permission rules change.

## Structure and shared components

- `AccountHeader` pairs the title with the shared
  [ledger switcher](account-and-ledger-navigation.md#ledger-switcher). The
  current ledger's 44px trigger grows with its name into the space the title leaves,
  so a name is cut only once the row is full. The adjacent
  avatar opens the Settings, Appearance and Sign out menu.
- One row beneath the header holds the month picker, then search, sort, filters and
  **More** (⋯) (`MobileTransactionControls`), the same four 44px buttons in both
  ledgers. The first three change the list; More leads to other pages: Import &
  export, and in a group Split & settle. It is a `HeaderMenu`, the menu the avatar
  opens, even where it holds one entry.
- **Sort** (`TransactionSort`, shared with the desktop toolbar) lists the ledger's
  orders and applies one at once. Its icon is tinted, and its name says which order
  is on, whenever that isn't Newest. Sort by also stays in the filter panel, where
  saved views read it.
- The row is a grid: the month picker fills whatever width the buttons leave, up to
  60%, with one gap (`--row-gap`) along the row. From 156px, a phone about
  390px wide, it shows "Dec 2026"; narrower, this row alone shows "Dec" for the
  current year and "Dec ’25" for others (`formatTightMonth`, a container query in
  `mobile-transactions.css`). The label may use the empty edges of the arrows'
  targets. The picker takes the buttons' border here. Desktop keeps its labelled
  toolbar and full month. Month/day picking, reporting scope and disabled states
  remain owned by the existing controls.
- The shell owns that row, so the month stays usable while a ledger loads or fails.
  `SearchDialog` (`compact`) places its three icons there through
  `PhoneLedgerActions`, a portal into the row's slot.
- All / Expenses / Income is the first field in the filter panel, not a row on the
  page (see [Mobile transaction scopes](mobile-transaction-scopes.md)). A chosen type
  shows as a removable chip like any other filter, so a narrowed list never looks
  complete.
- Tapping search opens the field beneath the month row and focuses it; tapping it
  again closes the field and clears the query. A query set elsewhere, such as by a
  saved view, always shows the field, so results are never narrowed invisibly.
  Active filter chips appear below. With neither, the area takes no space.
- Pressing and holding any icon on this screen, including the header's, shows
  its name (`IconNames`, both ledgers); letting go does nothing. The name is the button's
  `aria-label`, so a new icon only needs that. Buttons with words are left out, and so are the tabs.
- `MobileTransactionTotals` and the record count share one line beside Select,
  wrapping the count beneath when amounts or translations need the room, with tabular figures and positive income ink. Integer-cent
  calculations and formatting remain at their existing call sites. Large amounts
  wrap. While selecting, the row becomes the selection toolbar and the totals
  step aside until Done.
- Records are grouped by day, on desktop too (see
  [Desktop density](desktop-transaction-density.md)). `LedgerDayHeading` states the day and what was spent
  on it (or the income, on a day with nothing else), and rows drop their own date.
  Every record dated after today sits under one **Upcoming (1)** row, collapsed
  until tapped (`useLedgerDays`); opened, each keeps its
  date, in the merchant's ink (`RecordSummary`, both ledgers). It stays open while
  selecting, so Select all never picks unseen records, and when the list holds
  nothing else. In Personal it also lists purchases still
  [pending at the bank](bank-sync.md#pending-purchases), which count in no amount.
  Upcoming spending still counts in the totals row, which is why
  that can exceed the latest point on the Trends chart. The figures come from
  [`day-groups.ts`](../src/lib/transactions/day-groups.ts) and count records as the
  totals do: refunds reduce spending and excluded records count toward nothing.
  Headings total the whole filtered list, so a day split across two Group pages
  reads the same on both. Sorting by amount has no headings; rows show dates.
  Headings are a neutral `--day-heading-bg` band, mixed from the page canvas in every
  theme (`globals.css`), with the day in `text-primary-dark` and the total in ink. It must
  stay different from the selected-row colour: sharing the primary tint made unselected
  days look selected. A closed Upcoming row has no band, so it doesn't merge with the
  day beneath it.
- While selecting, each day heading has a checkbox that selects the whole day, on
  desktop at any time. It covers the same records as the heading's total, so in a
  Group that includes any on the next page. A dash means part of the day is
  selected; pressing it completes the day, and pressing again clears it. At the
  Group limit of 200 it can only clear. Upcoming spans many dates and has none.
  **Select all** becomes **Select none** once everything listed (or the Group limit)
  is selected.
- `MobileSelectionBar` becomes a plain count/action row when idle; active bulk
  selection retains its toolbar and full action disclosure.
  Its Actions menu may use 60% of the screen height, so every action shows without
  scrolling except on very short screens.
- Existing row/detail/menu components remain in use. Transactions rows have a
  56px minimum under day headings (64px otherwise), bounded amounts, truncated merchant metadata and 44px menu targets;
  Group retains payer/split information and can grow taller. Positive Personal
  amounts and Group refunds use the existing positive token on this surface.
- `ScrollRecordAction` clears measured bottom navigation, visual-viewport keyboard
  offsets. Page-end clearance reserves room for records and
  menus beneath the floating action. Existing keyboard hiding remains in place.
  The button also hides while scrolling down and returns on the way up.
- Until Personal rows first arrive (`transactionsLoading`), the list shows
  placeholder rows and withholds totals, the count and "No matching transactions",
  none of which are true yet. A later refresh keeps the rows already on screen.
- Shared mobile tabs show four destinations as icons, without visible labels.
  The active icon has a soft tinted capsule.
  Other mobile pages inherit this navigation treatment; desktop navigation does not.

## Validation

Regression coverage includes Transactions account access, existing context guards,
search/filter behavior, selection across pagination, record actions, incremental
Personal lists and bottom navigation mapping. CSS must also be checked in the
production bundle and visually at narrow widths across all six appearance modes.
Physical iOS/Android keyboard, autofill and installed-PWA safe-area checks require
real devices; a browser preview cannot establish those platform behaviors.

Implementation checks: lint, production build/type checking and the full suite
pass (829 tests, 50 existing environment/integration skips). Isolated previews
rendered from the real components with fictional data and production CSS were
checked for Personal/Group across all six theme modes at 320px and 393px. No
horizontal page overflow was found; long group/merchant names remained bounded,
million-dollar totals fit at 320px, and record menus retained 44px targets. The
initial full run hit an unrelated manual-entry timeout; its focused rerun and
the subsequent complete suite passed without changes to that code.

Live authenticated add/edit flows, physical-device safe areas/keyboards and a full
desktop visual comparison were not exercised. The existing functional suite
covers selection, paging, filters, entry validation and navigation. No production
account data or deployment was changed for these layout checks.
