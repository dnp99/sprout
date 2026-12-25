# Desktop transaction density

Personal and Group Transactions use a compact desktop layout from 1024px. Search and its advanced-filter disclosure share the toolbar with secondary actions and Add transaction. Transaction types and business/payer filters appear on the preceding row, above the search/action toolbar. On narrower desktop windows the toolbar wraps rather than hiding controls; opening advanced filters expands the same toolbar naturally.

Rows are 56px tall in both ledgers. Personal’s `TRANSACTION_ROW_HEIGHT` is the source for both the rendered row and virtualized offsets, so scrolling a large ledger cannot drift from the row geometry. Group rows use matching 56px minimums and may grow for additional metadata. Table headings are 44px high and totals footers use reduced vertical padding while retaining labels and financial context. Category rail options also use compact desktop spacing. All themes share this geometry, while mobile layouts and touch targets remain unchanged.

In date order (the default), both tables group rows under 36px day headings with the day's spending, and gather records dated after today in one collapsed **Upcoming** row, sharing [the phone lists' rules](mobile-transactions.md). Rows keep their date column. Upcoming also opens when it holds a selected record, so the header checkbox never selects unseen ones. In Personal it also lists purchases still [pending at the bank](bank-sync.md#pending-purchases). Other sorts have no headings. `DesktopTransactionList` windows long Personal lists from the fixed row and heading heights through [`virtual-window.ts`](../src/lib/virtual-window.ts).

Each day heading has a checkbox in the row-checkbox column that selects that day;
see [Mobile transactions](mobile-transactions.md) for its rules. Because a box on every
day is too busy, it shows only while the heading is hovered or has keyboard focus, even
when the day is selected. Its space stays reserved, and touch screens always show it.

The selection toolbar covers the table header, so it carries the header's checkbox:
ticked when everything listed is selected (or the Group limit is reached), when pressing
it clears the whole selection, and otherwise a dash, when pressing it selects the rest.

Each desktop row leads with the transaction's category mark via the shared `EntitySymbol`, matching the mobile `TransactionCard`, the Overview agenda rows and the category filter rail. Following the shared design language, these icon tiles render as bare tinted lucide marks (no filled background) rather than a merchant-initial monogram, so the leading glyph reinforces the same category identity shown in the Category column.

This reclaims a dedicated search row and reduces repeated row/chrome spacing without hiding information, changing pagination or altering accounting. The number of visible records depends on viewport height, browser zoom, wrapping and any expanded filters or bulk controls.
