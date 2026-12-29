# Category menu

One menu sets a transaction's category everywhere, in Personal and Groups: the
category cell of a desktop transaction row, the Add and Edit forms, moving a
purchase to a group, and the import review table.

| Piece | Role |
| --- | --- |
| `CategoryMenuButton` | The field: shows the category and opens the menu |
| `CategoryMenu` | The menu's contents |
| `NewCategoryField` | Names a new category inside the menu |
| `TransactionCategoryPicker` | The form field: the button plus a hidden native select |
| `InlineCategoryPicker` / `GroupRowCategory` | The cell in a desktop Personal / Group row |
| `src/lib/categories/suggestions.ts` | Suggestions, search order and name matching (pure) |
| `src/hooks/useCategoryMenu.ts` | Each ledger's suggestions and how it adds a category |

On desktop it is a popover beside its field, at most 440px tall, that closes when
the page behind it scrolls or resizes. On phones it is a full-height panel with a
title and Close. It takes its colours from the ledger it was opened in.

## What it contains, top to bottom

1. **Search**, focused at once on desktop. On phones it waits for a tap, so the
   keyboard doesn't cover the list. It looks through full paths and ignores case and
   accents; names that start with the text come first. **Enter** picks the first
   match, which is highlighted, and does nothing before something is typed. Arrow
   keys move through the rows.
2. **Suggested**, up to three: what this merchant was given before, then the
   categories used most. The current category is left out. Suggestions come from the
   ledger's own records, never AI, and are hidden during a search or when there is no
   history. They don't use saved rules, which fill the category in by themselves.
3. **All categories**: every category under its parent, with nothing to open or close. A parent can
   be picked like any other row. A subcategory whose parent is missing is listed at
   the top level.
4. **Uncategorized**, only for an optional category that is set.
5. **New category**, always in view at the bottom. It asks for a name, starting with
   the search text, then adds a top-level category and picks it for this
   transaction. Typing a name that already exists picks that category instead. The
   icon, colour and budget keep their defaults until edited in Settings. If the menu
   is closed while the category is being added, the category stays and the
   transaction is left alone.

Income sources use the same menu without suggestions or New category; the form has
its own way to add a source. Import review leaves both out too: its rows already
carry a suggested category.

## Rows

In a row the full path shows when it fits, otherwise just the subcategory
(`CategoryPath`), because the end of the path is what tells categories apart.
Income rows in Personal keep their source dropdown. A group's income rows, and every
row in an archived group or while selecting, show plain text.

In Groups an expense and its refunds always share one category, so changing it on
any of them changes all of them (`setGroupEntryCategory`, through the versioned bulk
endpoint). If someone else changed the record first, nothing is saved and the list
reloads.

## Forms

Choosing a row updates only the category and closes the menu; closing without
choosing leaves the draft untouched. The parent editor owns browser Back; the menu
closes through Close, Escape, a click outside or a choice, without adding a history
entry.

## Desktop transaction filter rail

The shared Personal/Groups desktop rail has a local search below its heading.
It searches option names/full paths (categories or income sources), reveals
matching children beneath their parent, and preserves the active table filter,
counts and manual expansion state. Clearing search restores the full list.
“All categories”/the equivalent all-sources action stays visible as a reset.
The former instruction subtitle is omitted and leaf rows reserve no disclosure
column, leaving more room for readable names. Mobile filters are unchanged.

Entry fields place Category on its own full-width row directly beneath Amount,
before Merchant/description and transaction type.
The next row holds Transaction date and the Group payer/recipient together;
Personal date uses the full row. More details follows. Group category options
retain parent IDs so the menu shows the same hierarchy as Personal.

The desktop rail search is 36px high and retains shared control typography.
Its concise hint is “Search categories…” (or the current dimension’s name).
Collapse/expand uses Lucide ChevronLeft/ChevronRight with existing localized
tooltips and accessible labels; surfaces and focus use semantic theme tokens.

The desktop rail heading and collapse chevron share a vertically centered flex
row; removing the subtitle must not leave the title aligned to the button’s top.

On desktop the current entry order is Amount → Category → Merchant/description →
Transaction date / Group payer → transaction type → More details. The type
control remains shared and keeps its existing options and behavior. Phones ask
for the merchant first; see [`shared-transaction-entry.md`](shared-transaction-entry.md).

Rail parents with children use the shared `CategoryBranchTrigger`: icon, name, count
and chevron belong to one full-width expansion button at least 44px tall. Expanded
branches start with an explicit “[parent] only” action, which filters to the parent
exactly. Expansion never selects a category.

## Branch transaction counts

In the desktop Personal/Group transaction filter rail, a parent expansion row
shows the sum of transactions assigned directly to that parent and its children.
For example, Housing with no direct transactions and two child categories with
one transaction each shows 2. “Housing only” inside the branch still shows 0,
since it filters only direct Housing assignments. Child counts and the All
categories count retain their existing meanings. Collapsing a branch or searching
category names does not change its total; the ledger's other applied filters
continue to determine which transactions are counted. This display aggregation
does not alter category matching or financial totals.

## Default rail expansion

Category branches in the Personal/Group desktop transaction rail start collapsed,
including categories loaded after the rail mounts. Clicking a parent row toggles
only that branch. An initially selected child or a selection made elsewhere
reveals its parent so the current filter stays visible. Category search reveals
matching branches temporarily; clearing it restores manual expansion state.
This does not collapse the entire sidebar or change the selected filter/counts.
