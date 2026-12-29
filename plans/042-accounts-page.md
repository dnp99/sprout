# 042: Accounts page and icon-only bottom bar

**Status:** approved. Steps 1 (icon-only bottom bar), 2 (Accounts page) and 3 (balances) built
2026-12-27; step 4 is not started.

People with [bank sync](040-bank-sync-plaid.md) get a page for their bank accounts: what is in
each one, what was bought from it, and whether syncing works. Today that is a card inside
Settings, which lists accounts on one line and gives Disconnect the most weight.

## What people see

**Accounts page**, a full page like Transactions, in Personal only.

- Accounts grouped as **Cash** and **Credit cards**, each with a total. A card's balance says
  "owed". There is no combined total: Sprout only knows the accounts someone connected.
- Opening an account shows its balance and purchases, pending ones first, using the same rows
  as Transactions. Desktop shows the list and the chosen account side by side.
- Under the accounts, each bank shows when it last updated, with **Manage**.
- **Manage** holds the status, start date and Disconnect. A bank that needs a new sign-in says
  so on the page itself, with Reconnect and the date its balances are from.

**Getting there**

- Phone: an **Accounts card on Home**, shown once a bank is connected. It lists each account
  and its balance, and opens the page.
- Desktop: an **Accounts** item in the sidebar. Desktop Home stays as it is.
- Settings: the Banks card becomes a link to the page. This is also how someone connects their
  first bank on a phone.
- Only people with bank sync see any of this. If it is switched off, someone with a bank still
  reaches the page to disconnect.

**Bottom bar on phones**

- The bar shows **icons only**, in both Personal and Groups, since they share it. It already
  looks like this while scrolling down; it would now stay that way, with no animation.
- Tabs keep their order, 44px targets and names for screen readers. The selected tab keeps its
  tinted pill.
- The trade-off: arrows and a grid say less to a new person than "Transactions" and "Budget".

## Balances

- **No extra Plaid charge.** `/accounts/get` is free. (`/transactions/sync` returns balances too,
  but only for accounts with something new.) The paid call is `/accounts/balance/get`, for live balances, which
  this does not use.
- **They can be behind the bank's app.** Plaid usually refreshes them about once a day, so the
  page always says when they were updated. There is no "Refresh" button, which would need the
  paid call.
- Sprout shows the **current** balance. The available one is often missing. For cards, a
  positive number is money owed and a negative one is credit; a missing balance shows a dash,
  never $0.
- Balances are for information only. They never enter a budget, report, export or alert, and
  are never sent to AI or shown to group members.
- A balance will not equal the purchases listed: those begin at the start date and leave out
  anything deleted.
- **Agreement comes first.** The consent note gains a line about balances. Someone who
  connected before that sees "Show balances" on the page with the same wording, and nothing is
  saved until they accept.
- Disconnecting deletes the saved balances.

## How it is built

- **Data:** use the existing `accounts.current_balance_cents`, in cents, written in the same
  database transaction as a sync, so `last_synced_at` is its date. One additive migration adds
  a flag to `bank_connections` recording that balances were accepted.
- **API:** extend `GET /api/bank-sync` with account type, balance and last update. Add the
  account id to a transaction's `bankAccount` and to pending purchases, so the page can filter
  what is already loaded. `bank_pending` stores only the connection today, so step 2 needs a
  small migration that adds its account.
- **UI:** a new `/accounts` route, desktop view and phone screen. Move the connect, reconnect
  and disconnect logic out of `BanksCard.tsx` into a hook so it exists once.
- **Returning from a bank's own site** lands on a fixed address registered with Plaid. Keep that
  address and send people on to Accounts, so nothing changes in Plaid's dashboard.
- **Bottom bar:** remove the labels and the shrinking from `LedgerMobileTabs`. The floating Add
  button still hides while scrolling down, so `useScrollingDown` stays.

## Steps

Each is tested and shown before the next one starts.

1. **Icon-only bottom bar.** Independent of the rest. Built, then changed 2026-12-29: labels are
   back, and only scrolling down leaves the icons alone; see
   [mobile navigation](../docs/mobile-bottom-navigation.md).
2. **Accounts page without balances:** list, purchases for one account, Manage, sidebar item and
   the Settings link. Built; see [Accounts page](../docs/bank-sync.md#accounts-page). At the
   user's request it also split Settings' "Personal capture" into Banks and Siri & WhatsApp.
3. **Balances:** consent wording, migration, saving them on sync, showing them. Built; see
   [Balances](../docs/bank-sync.md#balances).
4. **Accounts card on phone Home.**

Every step covers Cozy, Elegant and Vibrant, light and dark, all four languages, and docs
(`bank-sync.md`, `mobile-bottom-navigation.md`, `account-and-ledger-navigation.md`, and the tab
rules in `CLAUDE.md` / `AGENT.md`).

## Not included

Net worth, balance history or charts, investments, credit limits, live balances, adding or
removing accounts after connecting, and changing the start date.

## Open question

With the labels gone there is room for a fifth tab. Should Accounts be a tab as well as a Home
card? This plan says no: Groups share the bar and have no accounts, and most people do not have
bank sync, so the bar would differ between people and between ledgers.

## Sources

Plaid docs, read 2026-12-26: [billing](https://plaid.com/docs/account/billing/),
[accounts](https://plaid.com/docs/api/accounts/),
[Transactions](https://plaid.com/docs/api/products/transactions/).
