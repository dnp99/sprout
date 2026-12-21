# Budget Tracking

Sprout's Budget screens are month-aware tracking views, not just allocation
editors.

## What the screen shows

For the selected month, the summary card leads with what is left (or how far over)
of the monthly budget, then shows spent, allocated and not-yet-allocated amounts.
In Personal it splits what is left:

- **Set aside for fixed** is the unspent part of the Fixed section's budget, never
  below zero. It is hidden when nothing is planned as Fixed.
- **Free to use** is what is left minus that. It regroups the month's real figures and
  is not a forecast.

Each section header has its own meter, what is left and an "N over budget" count, so a
collapsed section cannot hide a problem. Rows depend on their status:

| Status     | When                                     | Shown                                                |
| ---------- | ---------------------------------------- | ---------------------------------------------------- |
| over       | spent more than its budget               | red meter and red "over" amount                      |
| near       | 75% used or more, including exactly 100% | amber meter                                          |
| ok         | below 75%                                | green meter                                          |
| unbudgeted | spending but no budget                   | "$50 spent · No budget" and **Set budget**, no meter |
| unused     | no budget and no spending                | folded under **Show unused categories**              |

Rows are ordered over, near, unbudgeted, then ok, keeping the ledger's order within each.
Subcategories stay with their parent, which takes the place of its most urgent row and
gets a heading when two or more of the family are in use
([`src/lib/budget-organize.ts`](../src/lib/budget-organize.ts)). If nothing in a section
is in use, its rows are listed instead of folded. **Set budget** opens the editor with
the cursor in that category's field.

Selecting a category opens a category-detail drill-down on both surfaces rather
than redirecting to the Transactions section. The detail pairs spend-versus-
budget progress with the category's transactions and supports editing the
category or opening an individual transaction. Mobile presents this as a
transient screen; desktop keeps it inside Budget with a back action and scopes
the list to the currently selected Budget month.

## Grouping

Budget rows are grouped into:

- `Fixed`
- `Flexible`

Each category can explicitly be set to `Fixed` or `Flexible` in the category
editor. That choice is stored and drives both the Budget and Trends (fixed or flexible) groupings.

Existing categories retain the previous inference until edited: `Fixed` comes
from active recurring expense coverage (for example rent or another recurring
bill linked to the category), plus a small bills/rent-style fallback. All other
legacy categories are treated as `Flexible`. The editor calls this state
**Automatic** so a user can keep the legacy behavior or choose a fixed value.

## Shared derivation

The shared view-model lives in
[`src/lib/budget-view.ts`](../src/lib/budget-view.ts). Web and mobile both use
it so the summary totals, group assignment, and row math stay consistent.

The summary card and category sections are shared too, in
[`src/components/shared/budget-tracking`](../src/components/shared/budget-tracking);
`compact` selects the phone density. Personal and Group render the same components.

It combines:

- allocation math from [`src/lib/budget.ts`](../src/lib/budget.ts)
- month spend from [`src/lib/trends.ts`](../src/lib/trends.ts)
- an explicit category preference, with recurring-aware inference as the
  backward-compatible fallback

## Editing

Personal has one budget editor,
[`EditBudgetDialog`](../src/components/shared/budget-editor/EditBudgetDialog.tsx):
a centered dialog on desktop
([`EditBudgetModal`](../src/components/web/EditBudgetModal.tsx)) and a full-screen
one over the Budget tab on phones
([`BudgetSetup`](../src/components/mobile/screens/BudgetSetup.tsx)).

- **Pinned summary and Save.** Allocated of the limit, a progress bar and what is
  left (or over) stay above the scrolling plan; Save stays below it. Both follow
  what is typed, not what is saved.
- **Grouped categories.** Subcategories sit under their parent with a group total.
  A parent's own amount is the `(general)` row: allocations are independent, so
  the total is the parent's amount plus its children's. Groups with money start
  open and all-zero groups start collapsed. Opening, closing or editing a group
  fixes its state until the editor closes. Rows without an amount are muted and
  show a dash.
- **Manage** in a section heading reveals the delete icons; they are hidden
  otherwise. Every delete is confirmed.
- **Everything saves on Save.** Amounts, the limit and new income sources are a
  local draft ([`useBudgetPlanDraft`](../src/components/shared/budget-editor/useBudgetPlanDraft.ts)).
  Closing with edits (X, backdrop, Escape or phone Back) asks before discarding
  them. Two actions do not wait for Save: a confirmed delete, and creating a
  category through its own form.
- **Save is blocked** while allocations exceed the limit, an amount is unreadable
  or a new income source has no name. The reason is shown above the button.

Save sends only changed amounts to `PATCH /api/budget`
([`src/lib/budget-plan`](../src/lib/budget-plan)). It runs in one transaction: if a
category or source no longer exists, nothing is saved. It never writes names or
icons, so it cannot undo an edit made elsewhere. In the store, `webBudgets` always
mirrors saved category budgets.

The limit, category amounts and expected income are one standing Personal plan, not
one per month. The month under the title is the month being viewed.

Both ledgers' editors use
[`BudgetDialogShell`](../src/components/shared/budget-editor/BudgetDialogShell.tsx) for
the frame, pinned summary, Save and discard question.

The tracking view is intentionally read-first; the editor remains the single
place for changing the total budget, category allocations, category group, and category list.
On desktop, `Add category` is also promoted to a primary Budget-header action
that opens the shared category form directly; `Edit budget` remains a secondary
action for changing the total pool and per-category amounts.

## Group Budget

The group page ([`GroupBudget`](../src/components/groups/GroupBudget.tsx)) matches
Personal's on desktop and phone: the same card, the same rows, and a pencil that opens
[`GroupBudgetDialog`](../src/components/groups/GroupBudgetDialog.tsx). Its view-model is
[`src/lib/groups/budget-view.ts`](../src/lib/groups/budget-view.ts). What differs:

- **One budget per month.** The dialog edits the month being viewed and includes
  **Copy previous month**, which replaces every row in the draft and saves nothing
  until Save.
- **Sections are parent categories.** Group categories have no Fixed/Flexible setting.
  A parent's own amount is its `(general)` row; parents without children share
  **Other categories**. Sections with nothing planned or spent fold together under
  **Show unused categories**. There is no set-aside split.
- **Rows add up to the month's spending.** Uncategorized spending gets its own row, and
  an archived category stays listed while the month has money in it.
- **No Income tab.** Group budgets do not store expected income.
- **No budget yet** shows a **Set a budget** prompt. Only sections with
  spending are listed then, without meters or "over" amounts.
- **Archived groups** have no edit action.

Selecting a row opens the group's Transactions filtered to that category and month.

## Income sources

Budget separates **Expenses** and **Income** with an Expenses/Income tab control
(Expenses is the default). The Income view records each source's expected monthly
income in cents, alongside received positive transactions for the selected month.
Its expected, received, and remaining totals do not affect expense allocation or
Fixed/Flexible grouping. Sources are added or edited in a modal form and can be
deleted without deleting their transactions.
