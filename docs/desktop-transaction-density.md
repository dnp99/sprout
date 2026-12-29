# Desktop Transactions

From 1024px, Personal and Group Transactions share one layout: the list in the middle, and
two optional panels, **Categories** on the left and **Summary** on the right. Phones have
their own layout ([mobile-transactions.md](mobile-transactions.md)), which this page does
not affect.

## Toolbar

Search, Filters and Add transaction are on the first row. The second holds the types, then
Categorize, **Edit multiple**, **Sort** and, at the end, Saved (Personal) or Split & settle
(Group). To stay on one row, buttons drop to their icons as panels or a small window narrow
the toolbar: Saved and Split & settle first, then Edit multiple and Sort (`data-tool-label`,
container queries in `desktop-transactions.css`). A button without its word shows it in a
tooltip as soon as it is pointed at or reached with the keyboard (`ToolLabel`), and screen
readers always have it. Longer languages and the Categorize button may still wrap.

- **Sort** is a `Select` that `TransactionFilterControl` adds for both ledgers, from the same
  options as the Filters panel and writing to the same setting.
- **Edit multiple** shows the checkboxes and the bar of bulk actions above the list; it then
  reads **Done**, which clears the selection and hides them. While it is on, pressing a row
  ticks it. The bar's checkbox selects everything listed, or clears it.

## Rows

A row has the merchant, category, payer (Group) and amount, then an arrow. Pressing it opens
the record, where every action lives: Edit, Exclude from budget, Move to group and Delete in
Personal; Edit, Refund and Delete in a group. There is no row menu. Personal's category
control and a group's split icon still work in place. When the record was added is stated in
the record, not on the row.

- Where a parent and its category don't both fit, a group row and the Summary show only the
  category (`CategoryPath`), never a cut-off parent.
- The line under a Personal merchant gives its bank account, then its note
  (`RowAccounts`). Accounts of a bank that is no longer connected keep their name.
- In date order, rows sit under 36px day headings with the day's spending, and records dated
  after today gather in one collapsed **Upcoming** row, sharing
  [the phone lists' rules](mobile-transactions.md). A row states its own date only where no
  heading does: under Upcoming, and in the other sorts.
- Upcoming opens when it holds a selected record, so selecting everything never picks unseen
  ones. In Personal it also lists purchases still
  [pending at the bank](bank-sync.md#pending-purchases).
- While editing multiple, each day heading has a checkbox for that day. It shows only on hover
  or keyboard focus, with its space reserved; touch screens always show it.

Personal rows are exactly 56px (`TRANSACTION_ROW_HEIGHT`) because `DesktopTransactionList`
windows long lists from fixed row and heading heights
([`virtual-window.ts`](../src/lib/virtual-window.ts)). Group rows are at least 56px.

## Panels

Two icons in the page's title row, before the month, open and close them. Each icon shows the
side its panel is on, is filled while the panel is open and names itself in a tooltip
(`TransactionPanelButtons`, placed there through `HeaderActions`).

`useTransactionPanels` decides what is open. The choice is kept on the device
(`sprout-transaction-panels`) and shared by both ledgers. Summary starts open and Categories
closed; either, both or neither can be open.

| Window          | Both panels                              |
| --------------- | ---------------------------------------- |
| 1440px and over | Fit beside the full sidebar.             |
| 1200 to 1439px  | Fit once the sidebar shrinks to icons.   |
| Under 1200px    | Don't fit. Opening one closes the other. |

The sidebar shrinks only when someone opens the second panel, never because the page was
opened: if both are remembered but don't fit, only Summary shows. It returns to how it was
when a panel closes, the page is left or the window grows. Reopening the sidebar by hand
closes Categories instead. None of this touches the person's own saved sidebar choice
(`stepSidebarAside` and `restoreSidebar` in `useSidebarCollapsed`).

**Categories** is the browser described in
[transactions-category-rail.md](transactions-category-rail.md).

**Summary** (`TransactionSummary`) covers every record that matches the filters, not only the
page shown:

- the number of transactions and their date scope, with the header month's own count when it
  differs;
- income, spending and net, using the day headings' rules (`dayRowTotals`): records excluded
  from the budget count toward nothing, repayments and refunds reduce spending, and notes say
  how many there are;
- up to five categories with the most spending (`topSpending`). Pressing one narrows the list
  and the figures to it, while the others stay listed so another is one press away; pressing
  it again shows everything. Spending without a category is stated only.

While Summary is closed, a bar under the list (`TransactionTotals`) keeps the number of
transactions, their dates and the net on screen, so opening only Categories never hides the
total. Opening Summary replaces the bar.

An open [record panel](transactions.md#record-panel) takes Summary's place, and that of Categories
below 1440px. Both return when it closes.

A group's list still shows 50 records at a time, with the pager under it.
