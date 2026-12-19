# Themed selectors and everyday calendar

Implementation is entirely in Sprout. Together is a read-only design reference;
its code, data and saved settings are not migration targets for modification.

## Value selectors

`src/components/ui/Select.tsx` replaces native visible select popups throughout
Personal/Group, forms, filters, import mapping and reports. Existing option
values and change handlers remain unchanged; a visually hidden native select
preserves form values, required validation and a real change event target.
The visible trigger is a combobox with a labeled listbox, selected state,
keyboard arrows, Home/End, initial-letter selection, Enter/Space, Escape,
pointer-away dismissal, disabled options and focus restoration after selection.
Menus portal above dialogs/tables to avoid clipping, reposition above when space
is tight, and close on outside scrolling/resizing. Ledger context is carried to
the portal so the correct Personal/Group variables still apply.

Cozy renders choices in a three-column grid with circular monochrome icons,
names and a selected check, following the inspected Together category menu.
Vibrant uses restrained bordered popovers with compact aligned icon/text rows.
Entity options carry `data-icon` identity metadata without embedding emoji in
text. Action menus retain their appropriate row layout and share theme surfaces.
Theme rules live in `src/app/controls.css`, imported after global tokens.
The category Add form and bulk assignment use the same visual language; icon
palette buttons become circular in Cozy. Light/dark are CSS-token variants.

## Date picker

`src/components/ui/DatePicker.tsx` replaces every native `<input type="date">`
(personal and group add/edit transaction, receipt import, import review rows,
group bulk date, repayments and split periods). The browser's own calendar is
OS-styled and ignores our themes, so it is never shown. Do not add a native date
input; use `DatePicker`.

- **Value API.** `value` and `onChange` keep the native contract: ISO
  `YYYY-MM-DD` (or `""`), and `onChange` receives a real input change event, so
  callers read `event.target.value` unchanged. A hidden text input after the
  trigger carries `name`, `required` validation and the change event (written
  through the native value setter so React reports it). `min`, `max`,
  `disabled`, `aria-*`, `onBlur`, `onKeyDown` and `ref` (the trigger button) are
  supported. A caller's `onKeyDown` runs first; `preventDefault()` keeps the
  picker from opening (the transaction form uses Enter to advance fields).
- **Trigger.** Shows the date localized with the store locale
  (`Dec 9, 2026`), or a muted "Choose a date" placeholder, plus a lucide
  calendar icon. Enter, Space or ArrowDown opens it.
- **Calendar.** Month title with previous/next arrows, a Monday-first weekday
  row (matching `EverydayCalendar`), and a fixed six-week grid so the height
  never jumps between months. Today has an inset primary ring; the selected day
  is filled `--primary` with `--add-fg` (`bg-primary text-onprimary`).
  Out-of-range days are disabled. The footer has **Clear** (or **Cancel** when
  the field is required, so a required date can't be emptied) and **Today**.
- **Keyboard and ARIA.** WAI-ARIA date picker dialog pattern: `role="dialog"`
  labelled by the month title, `role="grid"` with rows, column headers and
  gridcells (`aria-selected`, `aria-current="date"`). One roving `tabIndex=0`
  day; arrows move by day/week, Home/End to the week edges, PageUp/PageDown by
  month (Shift: year), Enter/Space choose, Escape closes. Focus returns to the
  trigger after choosing or Escape. Keys inside the overlay stop propagating so
  forms/dialogs above the portal don't react to them.
- **Desktop vs phone.** At `max-width: 1023px` it opens as a modal bottom sheet
  (backdrop, grabber, safe-area padding, 44px day and button targets).
  Otherwise it is a popover measured after render and clamped inside the
  viewport, below the trigger or above when there is more room there. Like
  `Select`, it portals into the nearest `[role="dialog"]` and copies
  `data-ledger-context`. The anchored popover closes on outside pointer, scroll
  or resize.
- **Themes.** `src/app/date-picker.css` reads only palette variables, so light
  and dark and the default/cozy/elegant themes need no forks. Cozy and elegant
  light share the select popover's mint-tinted surface. Elegant light's borders
  are transparent, so states use fills and inset rings, and the popover keeps
  its shadow. No icon sits alone in a `span`, so the cozy rule that strips
  icon-tile backgrounds doesn't apply.
- **Logic.** Pure helpers in `src/lib/date-picker.ts` (grid, month
  arithmetic with day clamping, range checks, key-to-day movement, UTC
  formatting) are unit-tested in `date-picker.test.ts`. The component is
  covered by `DatePicker.test.tsx`.

## Everyday ledger calendar

`EverydayCalendar` is shared by desktop/mobile Personal Overview and Group
Overview. It retains Together's Monday-first month/week grid, adjacent dates,
daily amounts, current-day badge, selected date, period arrows, Today/History
agenda, record editing, full-ledger link and a date-prefilled Add action. A week
can cross a month/year boundary; navigation loads the newly selected month.
Cozy uses soft rounded cells, pill controls and an inset agenda. Vibrant uses
hairline boundaries, smaller radii and a more structured layout. Existing
recurring calendar/reconciliation remains a separate scheduled-bills feature.

Personal reads the full loaded ledger. Excluded records remain inspectable but
contribute zero to spending/income; reimbursements reduce spending. Group reads
`calendarEntries` from its membership-checked snapshot for the complete visible
calendar date range, independently of the transaction table's 50-row page.
Voided group entries are omitted; refunds reduce spending and member repayments
are not household spending. Archived groups expose no Add or edit mutations.
All totals use signed integer cents and the shared money formatter.

Calendar arithmetic uses date-only UTC-noon keys and UTC date labels, matching
ledger reporting buckets rather than shifting imported midnight dates locally.
The highlighted current day uses the device's local calendar date, and so do
the Add dialogs' default date and Today/Yesterday shortcuts (`localCalendarDate`).
Reports read UTC date fields to match stored records, so their "now" is
`ledgerNow()` (the local day at UTC noon), never a raw `new Date()`; otherwise
months roll over early on evenings west of UTC. The server cannot know the local
day, so the client sends it as `/api/summary?today=YYYY-MM-DD`; `summaryNow`
ignores values more than a day from the server's date.

Never derive "today" from `occurredAtInputValue(new Date())`: that reads the UTC
day, which in Toronto rolls over to tomorrow after 7 pm EST and once mis-dated
evening entries. `occurredAtInputValue` is only for displaying stored instants. English and
French labels are maintained in the existing message catalogs. No database
schema or stored entity identity changes are required.

Tests cover month/leap-year/week boundaries, DST/year shifts, refund and income
accounting, selector pointer change events, disabled choices and keyboard use.

### Recent transactions and selected-day agenda

The calendar opens its agenda on Recent transactions (formerly History), showing
the latest loaded records up to the end of the visible week/month, newest-first,
so the list is not empty early in a week. Earlier weeks move the window back. Selecting a day switches the
agenda to that date and changes the Selected day tab label to its formatted
date. Returning to the day tab preserves that selection rather than jumping
back to today. The day heading and totals always describe the selected date.
The same renderer supplies these semantics to Personal and Group calendars.

The day tab's initial label is now Today (superseding Selected day). Clicking a
different date replaces that label with the chosen date; selecting today restores
Today. Before any explicit day selection, the Today button selects the actual
current day, including navigation back from a historical month. Recent
transactions remains the initial agenda view.

The [ledger switcher](account-and-ledger-navigation.md#ledger-switcher) is a
navigation menu with destination links.

### Compact vertical value menus

All Select menus now use vertical rows in both palettes, superseding the Cozy
icon grid. Empty icon placeholders are removed; real icons stay inline with
their label. Popups use a 180px minimum, 5–6px outer padding and 44px minimum row targets.
Positioning uses the actual option-count footprint so short upward-opening menus sit next to their
trigger rather than leaving a gap. Long lists remain scrollable.

Cozy menu/trigger fills are mint-tinted in Personal and peach-tinted in Groups,
including portaled menus. They retain native form and keyboard semantics.

Spending comparison choices read Monthly, Monthly avg. and Yearly; a short
description below the common controls preserves the exact baseline (previous
month, six-month average or previous year). These are label simplifications,
not new weekly/yearly accounting modes.
