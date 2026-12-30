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

Each section heading says what is spent, what is left and how many are over budget, so a
collapsed section cannot hide a problem. Rows depend on their status:

| Status     | When                                     | Shown                                                |
| ---------- | ---------------------------------------- | ---------------------------------------------------- |
| over       | spent more than its budget               | red meter and red "over" amount                      |
| near       | 75% used or more, including exactly 100% | amber meter                                          |
| ok         | below 75%                                | green meter                                          |
| unbudgeted | spending but no budget                   | "$50 spent · No budget" and **Set budget**, no meter |
| covered    | spending its parent's budget pays for    | "$50 spent", no meter and no **Set budget**          |
| unused     | no budget and no spending                | folded under **Show unused categories**              |

The Show / Hide unused row fills its card, so its keyboard focus outline is thinner and drawn
further inside than on other rows (`budget-unused-toggle` in `src/app/budget-editor.css`).

On phones, a line above the list says categories can be added, renamed or removed in
**Settings → Categories** and links there, because pressing a row opens its spending.
Both ledgers show it; an archived group does not. Personal's desktop rows have a pencil
instead.

### Three levels, and what starts open

Each level looks different at every size. A section is a plain heading on the page with its totals and
its number of categories. Its categories share one card below it. A subcategory's icon is
indented to its parent's name; on phones, one without an amount of its own is a single line,
except in a group beside **Set budget**, where its name would be cut off.

**A parent with subcategories can be closed too**, with the arrow at its left. Its row keeps the
family's amounts, and says "1 over budget" while a subcategory that is over is hidden. The rest of
the row still opens the parent.

Each time the page opens, on phones and desktop:

- **Personal:** Fixed is open with its parents closed, and Flexible is closed. Without a Fixed
  section, Flexible is open.
- **Groups:** there are no sections. Every category shares one card, and parents start closed.
  Pressing anywhere on a parent's row opens it in place, because it has no page of its own.

Changing the month keeps what is open. So does coming back from a category
([`useOpenSections`](../src/components/shared/budget-tracking/useOpenSections.ts)); nothing is saved.

### Desktop columns

On desktop every section, family and category has **Planned**, **Spent** and **Left** in the same
columns, in both ledgers ([`BudgetColumns.tsx`](../src/components/shared/budget-tracking/BudgetColumns.tsx)).
Phones keep the rows above. The summary card sits beside the list from 1280px and above it on
narrower desktops, where the columns need the width.

**A planned amount is underlined, and pressing it edits it in place**
([`usePlannedAmount`](../src/components/shared/budget-tracking/usePlannedAmount.tsx)):

- Enter or leaving the field saves; Escape cancels. A failed save keeps what was typed.
- It saves like the editor: from the month on screen onward in Personal, that month only in a group.
  A past Personal month says so while its amount is edited.
- **A family's figure is its total**, so typing a new total changes the parent's own amount and
  leaves its subcategories' amounts alone. It cannot go below what they already use.
- **Set budget** and **Covered** work the same way. Uncategorized spending, "(general)" rows and
  archived groups cannot be edited.
- An amount cannot be raised past the monthly limit. Lowering one is always allowed in Personal.
- Rows keep their places from the first edit until the page is reopened or the month changes.
- A group save sends the whole month, so saves there take turns.

### Parent budgets

**A parent's budget covers the parent and every subcategory without its own amount.** A
subcategory with its own amount has its own meter, and that amount adds to the parent's: Dining
$350 plus Takeout $200 is a $550 family. `coveringParent` in
[`src/lib/budget-family.ts`](../src/lib/budget-family.ts) is the only place that decides this;
nothing about it is saved.

- The family's heading has the meter and what is left or over, for all its amounts and spending.
  It is an ordinary row, so it also opens and edits the parent.
- Spending filed on the parent itself is listed as "Shopping (general)", when there is any.
- If only subcategories have amounts, the heading gives no left or over, because part of the
  spending was never planned for. If nobody has one, the heading has the only **Set budget**.
- "N over budget" counts a family that is over once. Overspent subcategories count only when their
  family is not over.
- In Personal, a covered subcategory sits in its parent's Fixed or Flexible section, beside the
  money that pays for it. Trends still uses each category's own setting, so the two can differ.
- In a group a parent keeps its heading even when only one subcategory is in use, and shows how many
  categories it has. If only subcategories have amounts, it still shows what is left of them.

Families and single categories are ordered over, near, unbudgeted, then ok, keeping the ledger's
order within each. A family counts as its most urgent part and gets a heading when its parent has a
budget and a subcategory is in use, or when two or more of its rows are
([`src/lib/budget-organize.ts`](../src/lib/budget-organize.ts)). If nothing in a section
is in use, its rows are listed instead of folded. On phones **Set budget** opens the editor with
the cursor in that category's field.

Selecting a Personal category opens its own page: spending against the budget, its
transactions, and Edit. `categoryPageRow` gives it the row's figures:

- **A parent** shows its whole family's spending, budget and transactions.
- **Its "(general)" row** shows only what was filed on the parent itself.
- **A covered subcategory** says "Covered by Shopping". The meter appears only when there is a
  budget this spending counts against.

The spending and the transactions are those of the month chosen on Budget, which the page names.
The budget is that month's own too. `useCategoryPage` supplies both layouts. On desktop the page
takes the list's place beside the monthly card, Back returns to the same spot with the same
families open, and the row's pencil still opens the edit form directly.

## Amounts by month

**A Personal amount counts from the month it was set in until a later month has its own.** Change
December and November keeps what it had. Change November and December follows, unless December was
changed itself. This covers the limit, category amounts and expected income. Groups differ: each
month has a separate budget, filled with **Copy previous month**.

- `budget_changes` holds one row per change: subject (category, income source or the limit), month
  and amount. An amount's first change also saves what it was before, under month `0000-00`.
- The amount on the category, source or user is always its latest one. Server totals, reminders and
  installed apps from before this read it there.
- An amount without rows applies to every month. Nothing before the table existed was recorded, so
  those past months show today's amount until it changes.
- Saving an amount that already applies writes nothing, so renaming a category does not pin it.
- A category or first limit created in December leaves earlier months without a budget.
- Merging categories adds both histories month by month. Deleting one deletes its history.

[`src/lib/budget-plan/history.ts`](../src/lib/budget-plan/history.ts) has the rules, used by the
server to save and the app to show. Screens read a month with `useMonthBudget`. Budget's forms and
the editor save for the month on screen, and say so when it is a past one; Settings and quick-add
fields save for now. `PATCH /api/budget` and the category and income source routes take an optional
`month` (`YYYY-MM`, not in the future); without it they mean the current month.

## Grouping

Budget rows are grouped into:

- `Fixed`
- `Flexible`

Each category can explicitly be set to `Fixed` or `Flexible` in the category
editor. That choice is stored and drives both the Budget and Trends (fixed or flexible) groupings.

A subcategory covered by its parent's budget is listed in the parent's section instead
([Parent budgets](#parent-budgets)).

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
`compact` selects the phone rows instead of the desktop columns. Personal and Group render the
same components.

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
  The first field is the parent's own, named after it, with "Covers subcategories
  without their own amount" under it. An empty subcategory field it pays for reads
  "Covered" instead of a dash, following the draft. Amounts stay additive, so the
  total is the parent's amount plus its children's. Groups with money start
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
mirrors each category's current budget.

The month under the title is the month being viewed, and changes count from there onward
([Amounts by month](#amounts-by-month)).

Both ledgers' editors use
[`BudgetDialogShell`](../src/components/shared/budget-editor/BudgetDialogShell.tsx) for
the frame, pinned summary, Save and discard question.

The editor is the place for changing the total budget and for changing many amounts at once. On
desktop, one amount can also be changed [in place](#desktop-columns).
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
  until Save. Each row shows the month's spending; a parent's includes the
  subcategories its amount covers.
- **One card lists every category**, because group categories have no Fixed/Flexible setting.
  Categories without children are rows beside the parents, with no arrow (`whole` on the
  `BudgetGroup`). A parent keeps its unused subcategories
  behind **Show unused categories** inside it, since two parents can use the same name. Families
  and single categories with nothing planned or spent fold together at the end of the card. There is no set-aside split.
- **Rows add up to the month's spending.** Uncategorized spending gets its own row, and
  an archived category stays listed while the month has money in it.
- **No Income tab.** Group budgets do not store expected income.
- **No budget yet** shows a **Set a budget** prompt. Only families with
  spending are listed then, without meters or "over" amounts.
- **Archived groups** have no edit action.

Selecting a row opens the group's Transactions filtered to that category and month. A parent's
`(general)` row leaves its subcategories out, so the list adds up to the figure pressed.

## Income sources

Budget separates **Expenses** and **Income** with an Expenses/Income tab control
(Expenses is the default). The Income view records each source's expected monthly
income in cents, alongside received positive transactions for the selected month.
Its expected, received, and remaining totals do not affect expense allocation or
Fixed/Flexible grouping. Sources are added or edited in a modal form and can be
deleted without deleting their transactions.
