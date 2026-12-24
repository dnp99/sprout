# Group Transactions

Group Transactions follows Personal’s responsive browsing hierarchy and shared semantic theme tokens. Desktop uses a collapsible category rail, toolbar, searchable table and totals footer. Mobile uses compact transaction cards, a selection bar and the existing floating Add action. Desktop Add transaction lives in the toolbar; Split & settle remains a secondary toolbar action.

## Filters and ordering

The default scope is the selected month. Searching switches to all dates; clearing search restores the month scope. Explicit date bounds continue to apply. Filters intersect transaction type (All, Expenses, Income, Refunds or Uncategorized), category, payer, date and absolute amount bounds. Group has no Personal Excluded flag. Amount bounds are parsed to integer cents before reaching the domain filter and validated again by the server.

Each group owns its income sources. Active members can add one from an income
entry form in a writable group. Names are case-insensitively unique within the
group. The source is optional and appears in transaction rows, the calendar,
Income filters and Trends. Older income without a source stays unassigned.
Group imports and copies into another group also start unassigned. Expense
category changes apply to expenses and their refunds.

The header navigates whole months. Choosing a month there returns to the
selected-month scope, clears explicit date bounds and leaves other filters
in place. Choosing a day in the header narrows that month to the day.
The Filters panel offers **Selected month**, **All dates**, a day or a custom
range. The shared calendar grid previews a single date or both endpoints and
can span months. Apply commits the draft, and applied dates are visible as a
removable chip above the ledger.
Browsing a period or opening a breakdown in Trends leaves Transactions'
month and filters where the user set them.

Desktop exposes type chips and Paid by directly. Mobile exposes All, Expenses and Income; advanced filters contain Refunds, Uncategorized, Paid by, category, amount and sorting. Both use the shared date-scope controls. Sorting supports merchant, category, payer, date and signed amount. Category search and ordering use category labels; payer ordering uses member names.

The shared domain search applies filters and sorting before server pagination. When the authorized full reporting ledger is available, the client uses the same helper for immediate filtering, category counts and totals across all matching records, rather than only the visible page. Pages contain 50 records.

## Records and selection

Desktop columns are Merchant, Category, Paid by, Date and Amount, with checkboxes and a row action menu. Mobile cards retain category, payer, recorded time and amount. The transaction date is shown next to the category in medium-weight ink, with the category and separator in muted ink. Split and edited badges remain alongside the merchant. Opening a record displays its details and shares; Edit and expense Refund are available from the details view and row menu. Archived groups remain read-only.

The desktop columns need 668px: the sum of the `GROUP_TRANSACTION_GRID` minimums, gaps and padding, repeated as the `.group-table-scroll` minimum in `desktop-transactions.css`. Change both together. The date column keeps 142px so the recorded time fits. This fits from 1024px with the Categories rail collapsed (its default below 1280px); narrower tables scroll sideways.

Desktop selection begins with table checkboxes; bulk controls appear inside the table header, with Set category and Delete (`SelectionDeleteButton`, shared with Personal) beside More. Delete asks for confirmation, is hidden in archived groups and is not repeated under More; phones keep it in Actions. Mobile Select enables checkboxes and a bulk action area. Selection carries record versions across pages, is capped at 200 records, and clears when filters change. Existing bulk permissions, version conflict handling, import/export and refund accounting remain unchanged.

All surfaces and interaction fills consume existing theme tokens, preserving Cozy, Elegant and Vibrant light/dark palettes. No database changes are required.

Validation covers filter parsing, serialization, intersections, sorting, selection across pages, the selection cap, record details and toolbar/menu actions. The modal focus fixture uses an explicit intermediate assertion for its synthetic DOMRectList so standalone TypeScript checks can validate the tests as well.

## Personal row-menu consistency

Personal desktop row menus use equally sized, labelled Edit, Exclude and Delete actions with 44px touch targets. The popup uses viewport-bounded fixed placement and opens above its trigger when space below is insufficient. Scrolling the ledger or resizing dismisses it so it cannot remain detached from a record. Already-excluded records retain the disabled Exclude action. Mobile Personal cards continue to open the existing editor directly, without adding a second row menu. Regression tests exercise desktop and narrow viewport bounds, dismissal and the Edit callback.

## Split breakdown

The Group Add and Edit transaction forms show a Split preview below the Date and Paid by row once a member-paid expense has a valid amount and category. The preview updates as the amount, category or payer changes. **Customize** gives this record [its own split](split-and-settle.md#custom-split-on-one-record). An unchanged calculated record shows its saved shares instead. Without a custom split, effective percentages come from the selected category, its parent or the group default. The same integer-cent allocator powers Split & settle, so the displayed shares add up to the entered amount. Invalid membership rules suppress the estimate until repaired.

The icon to the right of the amount opens the member breakdown on desktop and mobile. Desktop reserves that space across all records so amounts stay aligned. Hover or keyboard focus previews the breakdown on desktop and clicking keeps it open. On mobile, tapping the 44px icon opens it independently of the row. The popover opens below the icon when space permits and dismisses with Escape, an outside tap or ledger scrolling. Full transaction details show the same shares.

Member-paid expenses awaiting calculation show Estimated split. Calculated transactions, including refunds, show Saved split from the historical result. A later edit or category rule change leaves those saved shares intact until Split & settle replaces them. Income, uncalculated refunds and expenses paid from shared funds have no estimate. Saving the expense only records the transaction.

## Pagination and month counts

Desktop paging shares the totals footer: month count and filtered-match count on the left, compact range/arrows in the middle, visible cash total on the right. A single-page result (zero to 50 records) has no pagination controls. Mobile fixes the labelled compact pager directly above the measured bottom navigation, making it reachable throughout the list. A 56px pager strip has reserved page space; the floating Add action moves above it. Paging continues to use 50 records, disables unavailable/busy directions and retains cross-page selection. The desktop list returns to its top when a page is requested. Mobile scrolls the first transaction into view with clearance based on the measured sticky header. Single-page results have neither the pager nor its additional reserved spacing.

Both ledgers show the selected month's transaction count independently of search, category/type, payer and amount filters. Group counts exclude voided records; Personal counts use the loaded ledger/business dataset. These counts include budget-excluded records because exclusion affects financial totals rather than record existence. The visible total and filtered match count retain their existing meaning and may cover more than the selected month when browsing all dates. Neither count is a database-wide total beyond the authorized loaded dataset.

## Refresh feedback

Refreshing an already loaded Group ledger uses the shared animated Sprout mark in an absolute translucent `.record-loading-veil` overlay (82% semantic card colour with a 2px backdrop blur) inside the record viewport. Desktop centers the mark in the visible scrolling area; mobile places it near the top of the list. The explicit CSS colour mix is required because Tailwind alpha modifiers do not generate a usable colour for the plain `var(--card)` token. The veil softens stale records while keeping their layout visible; the record list is inert during refresh to prevent mouse or keyboard actions on stale rows. The table header and totals remain outside the veil. It never creates an extra row below the totals, changes the table height, replaces the navigation shell or displays an empty-results message while loading. Existing records remain visible and the list exposes `aria-busy`; the mark supplies the localized status label.

## Startup versus data loading

Full-page session startup keeps the animated Sprout mark. Once authentication is resolved, shared `LoadingRegion` uses quiet theme-token skeleton rows within the mounted page shell. This avoids a second logo splash moving from screen centre into the content area during the same refresh. `SkeletonRows` now renders the requested number of neutral placeholders (no shimmer or repeated logo), including its localized accessible loading status. Table refreshes with existing data still use the translucent record-area veil and Sprout mark.
