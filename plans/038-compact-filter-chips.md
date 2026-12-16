# Compact filter chips + one shared filter state

Status: **In progress** — all three slices built locally; browser-checked in dark mode (below); light mode, real-device and collapsed-parent checks still open.

Scope: the active-filter chip row under the Transactions search bar, on desktop
(`src/components/web/views/Transactions.tsx`) and phone
(`src/components/mobile/screens/Activity.tsx`), plus the group ledger that reuses
the same control (`src/components/groups/GroupSearch.tsx`).

## Problems (seen on Dec 13, 2026)

1. **Chips are too big.** Every chip is `min-h-11` (44px) with `px-3` and
   `text-control` ([`SearchDialog.tsx`](../src/components/shared/SearchDialog.tsx)),
   on desktop as well as phone. They are about as tall as the search input.
2. **Too many chips, with repeated text.** Choosing a parent category also adds
   one chip for each of its children. Desktop showed four chips for Dining
   (`Category: Dining`, `Category: Dining / Dining Out`, …) across two rows. The
   phone showed `Category: Groceries` next to `Category: Groceries / Food`. Every
   chip repeats the `Category:` prefix and the parent path.
3. **Phone and desktop keep separate filters.** Resizing the window swaps the
   desktop page for the phone screen. The phone reads different store fields, so
   desktop filters disappear on the phone layout and return on desktop. The two
   layouts can also show different filter sets for the same user.

   | Filter      | Desktop field                   | Phone field                                |
   | ----------- | ------------------------------- | ------------------------------------------ |
   | Categories  | `webTxnCategoryIds`             | `searchCategoryIds` (+ `searchCategoryId`) |
   | Search text | `webTxnQuery`                   | `searchQuery`                              |
   | Min / max   | `webAmountMin` / `webAmountMax` | `searchAmountMin` / `searchAmountMax`      |
   | Quick type  | `webTxnQuickType`               | `searchType`                               |

   The switch between them is in
   [`TransactionFilters.tsx`](../src/components/web/TransactionFilters.tsx)
   (`mobile ? s.searchCategoryIds : s.webTxnCategoryIds`, and so on). Only
   `txnCategory` and the dates are shared, and `txnCategory` is `"all"` whenever
   more than one category is selected.

## Plan

### Slice 1: compact chip size (both layouts)

- Visible pill: about 28–30px tall on desktop and 30–32px on phone, `px-2.5`,
  12px (desktop) / 13px (phone) text, a 12px ✕ and `gap-1.5`. Keep
  `bg-primary-soft`, `border-edge` and `rounded-full`.
- Phone keeps the design-system **44px touch target** without the size: an
  invisible hit area (`::before` with negative inset, or padding plus a negative
  margin) extends the tap area to 44px. Chip spacing grows to about 8px so
  neighbouring hit areas don't overlap.
- "Clear filters" matches the new chip height and stays text-only.
- Both layouts use the same visible size. Only the hit area differs.

### Slice 2: fewer, shorter category chips

Change `transactionFilterChips()` in
[`TransactionFilterChips.ts`](../src/components/shared/TransactionFilterChips.ts):

- **Collapse to the parent.** If a parent and all of its children are
  selected, show one chip with the parent's name. Its ✕ removes the parent and
  every child.
- **Partial selections** show each selected child on its own chip, by child name
  only ("Coffee & Tea", not "Dining / Coffee & Tea"). Use the full path only
  when two selected categories share a name.
- **Drop the `Category:` prefix** on category chips and show the category's
  icon (`EntitySymbol`) instead. Other chips (amount, dates, payer, sort) keep
  their prefixes.
- The accessible label keeps the full meaning, e.g. "Remove filter: Category
  Dining (all subcategories)".
- The Filters badge counts chips, not raw IDs, so Dining reads **1**, not 4.
- Put the grouping in a pure helper under `src/lib/transactions/`, with unit
  tests for: whole parent, partial parent, parent with no children, duplicate
  names, and removing a collapsed chip.

### Slice 3: one filter state for phone and desktop

- Merge each pair into a single store field and drop the `mobile ? … : …`
  switches. Proposed names: `txnQuery`, `txnCategoryIds`, `txnAmountMin`,
  `txnAmountMax`, `txnQuickType`.
- Update everything that reads or resets the old fields: `src/state/types.ts`,
  `initial.ts`, `transaction-filters.ts` (`personalAdvancedReset`),
  `business-view.ts`, `src/lib/pwa/ledger-view.ts`, `SavedViews.tsx`,
  `TransactionFilters.tsx`, `PersonalCategoryFilter.tsx`, `Activity.tsx`,
  `Transactions.tsx`, and their tests.
- Saved views and URL route sync (`useRouteSync`) must still read the same
  values. Saved views store filters in their own JSON, so no DB migration.
- Phone-only state that isn't a filter (sort selection, select mode, scope
  switch) stays where it is.

### Order and verification

1 → 2 → 3, one commit each. After each slice: `npm run lint`, `npm run test`,
`npm run build`. Check in the browser at desktop width, at 375px, and while
resizing between them with filters applied, in both light and dark. Update
[`docs/design-system.md`](../docs/design-system.md) (chip spec) and
[`docs/state-management.md`](../docs/state-management.md) (shared filter fields).

## Open questions

- Does the phone **global Search** screen (`mobile/screens/Search.tsx`) also
  use `searchQuery` / `searchCategoryIds`? If it does, decide whether it shares
  the ledger filters or keeps its own before merging the fields.
- Does the group ledger keep the same phone/desktop split? If so, fix it in
  Slice 3 too. Groups must keep filters separate from Personal (see
  [`022-groups.md`](022-groups.md)).
- Collapsed chip label: "Dining" or "Dining (all)"?

## Verification (2026-12-15, dark mode, sample data)

- Desktop (1024px): Groceries + Dining out rail selection shows two 28px chips
  on one row with icons and no `Category:` prefix; Filters badge reads 2.
- 375px with the same filters applied: both chips and the badge persist (shared
  filter state); chips are 32px with a 6px `::before` inset, a 44px tap area.
- Not yet checked: light mode, a physical touch device, and a collapsed parent
  chip (the sample data has no subcategories; covered by unit tests only).
