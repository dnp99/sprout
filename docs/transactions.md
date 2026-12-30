# Transactions

Transactions opens on the month in the header, on desktop and phones and in both
ledgers. **All dates** in Filters shows the whole history; its chip, Clear filters
or choosing a month returns to the month. Links to records that can be from any
month, such as a business's history or everything that needs a category, open on all
dates.

## Scope rules

- When browsing a month, every transaction-type filter shares the header month.
- Merchant and category search honors the selected scope and any applied dates.
  With **All dates**, it searches the full history currently loaded.
- Merchant search ignores spaces, punctuation and accents in both ledgers
  ([`merchant-search.ts`](../src/lib/merchant-search.ts)): "farmboy" finds "Farm
  Boy". This needs at least three letters or digits, and typed numbers still count.
- Active text-search results show month, day, and year on both web and mobile;
  ordinary month-scoped transaction rows keep the shorter relative date.
- An all-date desktop search labels the month selector `Searching all dates`.
- Desktop search is a compact 44px control. It shows an `All dates` scope badge
  and clear action while a query is active; `/` focuses it from outside an
  editable control, and `Escape` clears the current query.
- Clearing the query returns an ordinary filter to the selected month.
- Desktop totals use the same budget/reporting scope as Budget and Trends: rows
  marked **Exclude from budget** remain listed but count toward nothing, and the
  Summary panel states how many there are.
- On desktop, category filtering lives in an optional **Categories** panel beside
  the list. Its counts reflect the active month/search and type scope. See
  [desktop-transaction-density.md](desktop-transaction-density.md#panels).
- Pressing a desktop row opens the record, which holds **Exclude from budget**,
  **Move to group** and **Delete**. Exclusion is reversible there; Delete
  always asks for confirmation before permanently removing the transaction. The row
  disappears on confirmation and returns if the delete fails
  ([details](state-management.md#deletes)).
- With several records selected, **Move to group** moves the purchases among them to a
  group in one save, on phones and desktop. If none can move, it is disabled and says why
  ([details](group-share-to-personal.md#move-several-at-once)).
- When the **Income** type is active, that same desktop rail switches to
  **Income sources** instead of showing inapplicable expense categories. It
  supports All income sources, each saved source, and Unassigned income.
- Individual desktop expense rows open the shared
  [category menu](transaction-category-picker.md) from their category. Income rows
  use that same cell for an inline **Income source** picker instead; income has
  no expense category, and the picker updates only the selected transaction.
  Inline changes and edit-form saves and deletions all show the
  same success or error toast used by bulk transaction actions.
  Adding, saving or deleting one record names it in the toast ("Expense added",
  then merchant and amount); a Personal add from any composer also offers **Undo**
  ([`useTransactionToast`](../src/components/shared/useTransactionToast.ts)).
- Accounts that do not yet have any income sources receive a single **Main
  paycheck** source when their summary first loads. This safely provisions new
  and pre-income-source accounts without retroactively assigning a source to
  historical income transactions.

Filtering stays client-side through [`src/lib/search.ts`](../src/lib/search.ts).
The API currently caps the loaded working set, so “all history” here means the
transactions present in that working set rather than an unbounded database
query.

## Reimbursements

A **Reimbursement** is positive money returned for an earlier expense, not
earned income. Select **Reimbursement** in the Add transaction form (or change
an incoming e-transfer to it in the edit form), then select the category it
repays. For example, a `$300` Grocery expense and a `+$100` Grocery
reimbursement produce `$200` net Grocery spending. Reimbursements are excluded
from Income filters and income totals, while reducing the matching category,
budget, and Trends spending total. They are deliberately individual
transactions: the editor never creates a merchant-wide categorization rule from
a reimbursement. The Transactions filters offer a dedicated **Reimbursements**
view immediately after Income; reimbursements are excluded from both Income and
Expenses filtering so each view represents one financial activity type. That
filter shows a non-dismissible explanation banner on desktop and mobile so the
category and reporting treatment remains clear while reviewing reimbursements.
The desktop Summary counts a reimbursement as less spending, never as income,
and says how many are included.

## Desktop workspace

Personal and Group share the same toolbar layout on desktop. Live search and
**Filters** sit beside **Add transaction**. The second row holds transaction
types and list actions. Applied filter chips appear
immediately below those controls. **Edit multiple** adds checkboxes and bulk
actions, and the **Summary** panel gives counts and totals. The full layout is in
[desktop-transaction-density.md](desktop-transaction-density.md).

### Record panel

On the desktop Transactions page a record opens **beside the list** instead of in a dialog, in both
ledgers. Personal shows its edit form. A group shows the record's details, and Edit turns them into
the form in the same place. The open row stays highlighted.

- The arrows step through the records as listed, following filters and sorting; a group turns its
  page when needed. If a saved change takes the record out of the list, its old place decides what
  is next.
- Unsaved changes are never dropped: opening another record, stepping or closing asks first. A
  refresh in the background leaves a draft alone.
- Escape or the close button closes it. Saving in Personal leaves it open for the next one.
- It needs the room: from 1200px, or 1024px with the sidebar closed. Narrower windows, phones and
  every other page use the dialog.

`TransactionPanel` is the shared frame and `useRecordPanel` holds the draft and step rules.
`EditTransactionPanel` (Personal) and `GroupRecordPanel` reuse the dialogs' own forms.

## Advanced filters and saved views

The web Transactions toolbar and mobile Filters support inclusive dates,
amount bounds and category choices. Choose a day or the endpoints of a range
in the shared calendar grid and review the dates before applying. A range can
span months. Arrow keys move between days without selecting them. Applying
dates creates a removable chip and takes precedence over the header month.
Choose **Selected month** to follow the header and **All dates** to browse
across months.

Saved views are named server-side records containing transaction search and
filter criteria. Desktop opens them from the Saved toolbar control. Mobile
opens them from [the Filters sheet](transaction-filters.md#saved-views-on-mobile).
The API sanitizes the persisted filter JSON before saving.

## Add-form accessibility

The shared add-transaction form gives the required merchant/source input an
explicit localized accessible name. It follows the selected transaction type
and stays available after typing, rather than relying on placeholder text.

Personal income uses a single optional **Income source** field in Add and Edit.
A custom source can be added in the form and is selected in the draft. The
Income filter offers the same sources, including **Unassigned income**.

## Bulk actions

The desktop row grid reserves a fixed width for amounts, and money
stays on one line so negative signs cannot detach at the 1024px breakpoint.

Desktop table checkboxes and mobile Select mode support bulk categorization,
budget exclusion, and deletion. **Exclude from budget** preserves the original
transaction and category but removes the selected rows from budget and cash-flow
totals; it is reversible from that transaction’s edit screen. The bulk endpoint
is authenticated and scopes every selected ID to the current user.

On mobile, transaction filters wrap so every option remains visible without a
clipped horizontal rail. Select mode uses a stacked action panel: selection
controls first, income-source assignment only when at least one income row is
selected, then full-width exclusion/deletion actions. Controls retain 44px touch
targets, and the transaction list keeps enough bottom clearance to scroll above
the pinned Add transaction and tab-bar region.

On desktop, selection opens a compact contextual toolbar. Category and income
source menus apply a chosen value immediately—there are no separate Apply
buttons. Mixed selections remain type-safe: categories affect selected expense
rows, while the source menu states exactly how many income rows it will affect
and how many expenses it skips. Delete and Exclude are direct actions; More appears
only when selected rows are excluded and holds Include in budget. Delete always asks
for confirmation first. Each operation owns its loading/error state and reports its
result in the toolbar before the user clears the selection.

Merchant categorization rules are managed from Settings. Imports, captured
transactions and the categorization backlog use them, then what the person
usually chooses for the merchant; ordinary manual entry does not. A rule can
optionally be applied to matching non-excluded expenses when it is saved, and
deleting one never changes existing categories. See
[category-rules.md](category-rules.md).

## Overview calendar

Personal and Group Overview expose an everyday ledger calendar with daily
spending and income, month/week navigation, History and date-prefilled Add.
Record clicks enter the existing editors. Value dropdowns throughout the
transaction flows use the shared themed selector. See
[menus-and-calendar.md](menus-and-calendar.md).

## Mobile primary types

Mobile All / Expenses / Income now form the primary segmented navigation. Other
filters intersect the active scope rather than replacing it. See
[mobile transaction scopes](mobile-transaction-scopes.md) for Personal/Group
pagination, Search, swipe behavior and desktop isolation.

### Mobile Group record metadata

On phone layouts, the Group ledger's Details disclosure is a small rounded
chevron beneath the right-aligned amount. Its slightly deeper surface derives
from the current foreground/card tokens for both appearances and dark mode.
The visual glyph remains compact within a 44px touch target. Opening it reveals
recording author/time and any last-edit timestamp in an anchored panel. The
accessible Details label and native disclosure keyboard behavior are retained.
Desktop keeps the labeled inline disclosure. Personal transaction rows continue
to open their existing single-record detail view (they have no inline Details
menu).

### Mobile Group refund entry point

The phone ledger hides per-row Refund actions. Open an expense's Edit dialog
and choose Refund in its action footer to start the existing linked-refund flow.
This starts a separate refund draft from the saved expense; unsaved expense
changes are not submitted by that action. The form remounts between edit and
refund modes so amount, date and note drafts cannot leak between them. Income
and refund editors do not offer this action; busy and archived guards apply.
Desktop retains its per-row Refund action and existing editor layout.

On mobile, tapping a Group transaction row opens its single-entry editor instead
of displaying a pencil action. Its Details disclosure and expanded content keep
independent clicks. Batch-selection mode, busy state and archived Groups disable
row editing. Focused rows support Enter/Space; desktop keeps explicit actions.

Mobile Personal and Group transaction lists share a continuous rounded outline:
rows have no gaps or interior corner rounding, and alternating primary/card
mixtures (4% and 19% primary) distinguish adjacent records. The outer corners
retain each appearance's card radius. Selection/edit highlights retain precedence.
The container does not clip overflow, preserving anchored record disclosures.
Desktop stripe strength and spacing remain unchanged.

The connected-list radius selectors include the root appearance selector to
outrank Cozy's legacy card-radius override. Middle rows always have square
corners; first/last rows round only the outer top/bottom corners respectively.
