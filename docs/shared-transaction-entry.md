# Shared transaction entry

Personal and Group transaction entry use the same `TransactionDialog`,
`TransactionEntryForm` and `TransactionEntryFields` components. Both responsive
surfaces and both visual themes share width, spacing, labels, field boundaries,
required asterisks and inline error styling, calculator placement, date/category grid, notes and sticky
Save actions. The Personal mobile flow is now a dialog over its originating
ledger, matching Group entry; closing returns to the original Personal screen.

The numbered `Keypad` starts hidden beneath the amount in both modes. Its
Show/Hide control preserves the draft. Keypad digits, double-zero and backspace
use the same `appendAmountKey` cents logic as physical keyboard entry. While the
custom keypad is shown, `AmountEntry` uses `inputMode="none"` to avoid competing
native phone keyboards; hiding it restores numeric input mode. The shared body
scrolls on short viewports and the Save footer stays within the form. Merchant
label/calculator share a row and the input remains full-width below.

## Phone layout (below 1024px)

Where this section differs from the rest of this page, it wins on phones;
desktop keeps the layout described elsewhere here.

- The amount leads in large type, with Scan and Calculator as icons beside it.
- Today and Yesterday always sit beside the date picker. Business moves into
  More details, which starts open on Edit when a business is already set.
- Frequent categories disappear once a category is chosen.
- Save is full width below the scrolling fields and shows the amount. It stays
  tappable while something is missing (`incomplete`); pressing it shows every
  missing field and focuses the first. Entering an amount alone shows no errors.

On every screen size, `AmountEntry` also reads digits from keyboards that send
no usable key events (`typedAmountKeys`). Pastes are still ignored, because
"42" could mean dollars or cents.

## Category from the merchant

On every screen size Merchant comes before Category, because a known merchant
fills it in. New Personal expenses and reimbursements and new group expenses do
this; income, refunds and edits don't.

- The answer follows [category rules](category-rules.md) without the AI step: a
  rule, then the usual choice, then (Personal) an older automatic answer. A
  merchant with mixed choices stays blank. `useCategoryLookup.ts` builds it for
  each ledger and leaves out archived and deleted categories.
- `useMerchantCategory` only fills an empty category or one it filled itself,
  never one the person chose. It follows typing, recent merchants and scans.
- A line under the field says whether a rule or the usual choice filled it.
- Groups carry their rules in the snapshot. Personal reads `/api/rules` when the
  form opens: history answers until then, and still does if that request fails.
- Filling or saving never creates a rule.

## Type leads, quick-picks and shortcuts

Following the Add-transaction design board, the form is ordered so **type scopes
categories**: the Expense/Income/Reimbursement `SegmentedControl` renders directly
under the amount, above the category field (it previously sat near the footer).
Both adapters that pass `modeOptions` get this order.

Two quick-pick rows reduce typing, each derived purely from the ledger by
`src/lib/transactions/suggestions.ts`:

- **Frequent categories** — `frequentCategoryIds()` ranks a ledger's categories by
  how often they appear (income rows skipped), and the adapter maps the top ids to
  chips under the category field. Selecting a chip sets the category. Income mode
  has no chips (it categorizes by source); Group refunds omit them too.
- **Recent merchants** — `recentMerchantNames()` returns distinct merchant names,
  most-recently-used first (spellings of one place appear once, latest wins). The chips sit
  under the merchant input and fill it on tap.

Both are optional `TransactionEntryFields` props (`frequentCategories`,
`recentMerchants`), so callers that pass nothing (e.g. the edit form) are
unchanged. Chips keep a 44px touch target per the design system even though the
board drew them smaller.

The date field gains **Today / Yesterday** shortcuts (the device's local calendar
day, like the default value). They render only when there is no `dateCompanion`: Personal fills
the date row with them, while Group uses that slot for the "Paid by" selector, so
the two never compete.

Save spells out the action and running total —
"Save expense · $42.50" — via the shell's optional `submitLabel` prop (built from
the mode and amount with `saveExpenseAmount` / `saveIncomeAmount` /
`saveReimbursementAmount`). All busy/editing states
keep the plain label, and the label falls back to plain "Save" when the amount is
zero.

## Domain adapters

`AddForm` is the Personal adapter. It connects common fields to the Personal
store and adds optional income source, business and existing recurring controls.
Personal notes now use `addNote`, pass to the existing API note field, keep the
existing 280-character limit, and clear on successful save or reset.
`NewTransactionDialog` supplies validation, saving and close behavior to
Personal and Group Add on mobile and desktop.

### Changing the destination while adding

The Add transaction dialog uses the shared ledger switcher. Selecting a
different ledger replaces the form’s ledger-specific choices in place while
the originating workspace remains open behind the dialog. Amount in cents,
date, merchant, note and compatible transaction direction carry across.
Category, income source, business, recurring settings, and Group payer and
split choices are set anew for the destination. A Personal reimbursement
switches to Expense when moved to Group, with a visible notice explaining
that a Group refund needs an existing transaction. A Group note over 280
characters must be shortened before saving to Personal.

Group choices come from the selected group’s own snapshot. Destination reads
are cancelled on a new selection, and the form stays unavailable until the new
snapshot loads. Group writes use the destination ID and revision through the
existing mutation and retry path. Saving returns to the originating workspace;
edits and refunds stay scoped to their existing ledger.

Group `EntryForm` keeps its local draft, payer/recipient selector, refund
inheritance, split review, and delete/refund actions. It supplies
these extras to the same renderer; group notes retain their 1000-character
limit. `GroupApp` uses the same transaction dialog for new/edit/refund records.
The save action names its destination using **Saves to Personal** or the
current group name. The text sits directly above the button in the pinned
mobile header, desktop footer, and desktop Personal edit form. The button
references the full caption via `aria-describedby`. On narrow screens long
names can occupy two lines and remain available in full through the button
description and caption tooltip.
The amount display has no visible label,
while its input keeps its accessible Amount label and required semantics.
No category, payer, refund, split or permission logic moves into presentation.

Manual required amount/category rules remain in
[manual-transaction-validation.md](manual-transaction-validation.md). Personal
merchant/source text retains its existing requirement; Group descriptions
remain optional. Each adapter retains its save/API path and state isolation.
No schema or migration is needed; existing records are unchanged.

## Required-field feedback

Category shows `*` beside its visible label; Amount remains visually unlabeled.
There is no explanatory
required-fields sentence. Shared field state uses the common required validation
policy to mark invalid amount interactions, category blur, or a form submission
attempt. Initial autofocus does not mark a blank amount invalid. Errors use
`aria-invalid`, linked inline messages and the semantic danger token for a red
outline, including focused fields in Cozy/Vibrant and light/dark modes. Valid
corrections clear the state immediately. Select forwards invalid state to its
visible combobox trigger as well as its native select.

Personal's required merchant and the prefilled transaction date use the same
inline invalid treatment when cleared. Group merchant descriptions remain
optional. Native validation popovers are suppressed in favor of these themed
errors; native constraints and server validation continue to enforce validity.

## Responsive dialog geometry

The date/companion row (`transaction-date-details`) uses bounded outer columns
and an explicit `minmax(0, 1fr)` track inside each field label. Native iOS date
inputs have an intrinsic minimum width: bounding only the outer row or setting
`max-width: 100%` on the input can still let the inner label track grow over the
adjacent payer control. The date input has an explicit 100% inline width and a
zero minimum so its border stays within its column and preserves the row gap.
The same structure serves Personal and Group entry without changing date values,
picker interaction or payer selection. Below 1024px the date control also removes
the native WebKit bezel with `appearance: none`: iOS can otherwise paint its
intrinsic date surface beyond the bounded column. The existing themed field
border remains, and the internal date value can shrink/truncate for enlarged
device text without covering the payer. The native date picker, required state
and stored value are unchanged; desktop retains its native appearance. Physical
iOS verification is still needed.

Phone and tablet widths below 1280px share the compact 400px-max dialog and
full-width Save action. Desktop at 1280px and above uses a 560px-max dialog:
the amount is compact and left-aligned, date/category retain two columns, and Save
is a right-aligned action. Desktop has no numbered keypad or keypad toggle;
phone/tablet keep the optional hidden-by-default keypad. Resizing to desktop
restores numeric keyboard input even if the compact keypad was open. The
header/destination and Save remain visible while long content scrolls. Both
layouts render the same fields, draft state and validation; no parallel forms
or device-specific business rules are introduced. Close and other dialog
buttons use themed keyboard focus outlines, with system outlines in forced
colors. `transaction-dialog.css` owns responsive geometry for both appearances
and ledgers; other modal widths remain unchanged.

Dialogs whose ledger can change while open (Add transaction and Move to group) keep one
height on desktop, 720px or less on a short screen (`transaction-dialog-steady`), so the
window doesn't resize between Personal, a group and its loading state. Phones fill the
screen anyway.

On desktop the category list opens below its field, or above it when there is less than
360px below and more room above (`pickerPosition` in `src/lib/picker-position.ts`). It is up
to 440px tall and never covers the field. Opening only downward used to leave one visible row
near the bottom of a laptop screen.

The amount input nominates itself as the modal's initial focus target. The focus
boundary honors this after mounting instead of moving focus to Close, so typing
works immediately in both viewport layouts. Other dialogs retain their existing
first-control focus fallback and opener focus restoration.

## One layout for Personal and Group, Add and Edit

Personal Add, Personal Edit (desktop and mobile) and Group Add/Edit all render
`TransactionDialog` with `TransactionEntryFields` and the pinned Save footer, so
Save is reachable without scrolling. The legacy desktop Edit layout (uppercase
labels, stacked full-width fields, Save at the bottom of the scroll) and the
`sharedLayout` switch on `EditTransactionForm` were removed.

- **Edit actions:** on desktop Delete is on the far left and Save on the far right, with
  Move to group beside Save, so Delete is never next to it. Phones keep Save in the
  pinned footer and the others below the fields, Delete first, under a line. There they are filled with no
  outline, so they don't read as more fields (`.transaction-entry-secondary`).
- **Nothing to save:** when editing, Save stays disabled until a value differs from the
  record, and again if the edit is undone by hand.
- **Date row:** Personal passes **Business** as `dateCompanion`, the slot Group
  uses for **Paid by**. With a companion the Today/Yesterday shortcuts are
  omitted, as in Group.
- **More details:** Note, Exclude from budget, Recorded time (Edit) and Repeat
  automatically (Add) live there, collapsed by default. On Edit it starts open
  (`detailsOpen`) when the record already has a note or is excluded from the
  budget, so saved values are never hidden.
- **Apply to merchant:** the "also apply to other transactions" choice appears
  under the category, not in More details, because it surfaces as soon as the
  category changes.
- **Quick picks:** Frequent categories and Recent merchants come from
  `entryQuickPicks()` (`src/lib/transactions/suggestions.ts`), used through
  `useEntryQuickPicks` / `usePersonalQuickPicks` by Personal Add, Personal Edit
  and Group. Income shows no category chips, and archived categories are never
  suggested.
- **Reimbursement** stays a third segment in the Personal type control.
- Personal still saves through its own `updateTransaction` adapter; validation
  and money handling are unchanged.

Frequent / Recent quick-picks and the date shortcuts render the shared `Pill` (see
the design system); their row keeps a 44px band so clipping cannot cut the tap area.

## Default date

The form shows the device's own day until a date is picked, and Personal saves
exactly that day (`localCalendarDate()` in `commitAdd`). Never leave
`occurredAt` out of a manual entry: the server would stamp its current UTC
moment, which is already tomorrow during evenings west of UTC, so the record
would land under Upcoming.
