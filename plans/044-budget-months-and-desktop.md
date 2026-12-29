# 044: Budgets by month, and faster desktop work

**Status:** approved 2026-12-29. All five steps built, not released.

The remaining ideas from comparing Sprout with Monarch, in the order they are built.

## 1. Personal budgets by month

Personal had one standing plan, so changing it also changed how past months looked. Now a change
counts **from the month being viewed onward**, until a later month has its own change. Earlier
months keep their amounts, and a new month needs no setting up.

- Covers the limit, category amounts and expected income, because one editor saves all three.
- What a budget was before this shipped was never recorded, so past months keep today's amounts
  until something is changed.
- Groups keep their own model: a separate budget for each month, with **Copy previous month**.
- One additive table, `budget_changes`. Nothing is written until a budget is changed. Standing doc:
  [Amounts by month](../docs/budget-tracking.md#amounts-by-month).

## 2. Budget columns on desktop

Planned, spent and left as columns in both ledgers. Clicking a planned amount edits it in place.
It saves like the editor: from the month being viewed onward in Personal, that month only in a
group. Phones keep today's rows. Standing doc:
[Desktop columns](../docs/budget-tracking.md#desktop-columns).

## 3. Search from any page with ⌘K

Records, categories and pages of the open ledger. Ctrl+K on Windows and Linux. Standing doc:
[Search from any page](../docs/shared-navigation.md#search-from-any-page).

## 4. Desktop side panel for transactions

Opens and edits a transaction beside the list, with next and previous. Standing doc:
[Record panel](../docs/transactions.md#record-panel).

## 5. Empty strip on the Overview budget card

With Frequent spots beside it, the budget card stretches to the same height and leaves its last
strip blank. The chart now grows into it.

## Added while building

- [Closable parents and three visible levels](../docs/budget-tracking.md#three-levels-and-what-starts-open)
  on the Budget page.
- Frequent spots shows places one visit away when none has two.
- Groups on phones scroll one list instead of turning pages of 50.
