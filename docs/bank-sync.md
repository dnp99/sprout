# Bank sync

Optional bank sync for the **Personal** ledger, through Plaid. Design and phases:
[`../plans/040-bank-sync-plaid.md`](../plans/040-bank-sync-plaid.md).

**Built so far:** connecting a bank, choosing accounts, syncing its transactions, spotting
duplicates, signing in to a bank again, disconnecting, and ending access when a Sprout account is deleted.

**Live since 2026-12-25** for invited people, with the first real bank connected. Plaid's own
webhooks arrive and pass the signature check. Not checked yet: posted purchases against a
bank statement.

## Configuration

All values are server-only. Never give them a `NEXT_PUBLIC_` name.

| Variable          | Meaning                                                |
| ----------------- | ------------------------------------------------------ |
| `PLAID_CLIENT_ID` | From the Plaid dashboard                               |
| `PLAID_SECRET`    | The secret for the environment below                   |
| `PLAID_ENV`       | `sandbox` or `production`                              |
| `BANK_TOKEN_KEYS` | Encryption keys, `version:base64`, separated by commas |

- `PLAID_REDIRECT_URI` is optional; see [Banks with their own sign-in](#banks-with-their-own-sign-in).
- `PLAID_WEBHOOK_URL` is optional: `https://<your site>/api/bank-sync/webhook`. Plaid
  sends news there. It is fixed when a bank is connected, so set it before connecting
  one. Without it, banks sync once after connecting and then daily.
- If any in the table is missing, bank sync is off for everyone. A value that
  is present but invalid throws, so a typo is not mistaken for "off".
- `PLAID_ENV=production` throws outside a production build. Plaid's Trial plan
  allows ten real connections in total and never frees a slot, so development
  must use the sandbox.
- Use a different `BANK_TOKEN_KEYS` value in each environment. Create a key with:

```sh
openssl rand -base64 32
```

## Who has it

The `bank_sync` [feature flag](feature-flags.md) decides, on top of the settings
above. Use `invited` for the beta and `everyone` for the launch.

`bankSyncFor(userId)` in `src/lib/bank-sync/access.ts` returns the configuration
when the flag is on for that person and `null` otherwise. Connecting and syncing
must get their configuration this way.

Disconnecting and account deletion use `bankSyncConfig()` instead, so switching
the flag off never traps someone with a connected bank. While it is off, syncing
pauses and existing transactions stay; switching it on resumes from the saved
position. Connected banks may still cost money on a paid Plaid plan until they are
disconnected.

## Access tokens

A Plaid access token gives ongoing access to someone's bank data.

- `token-crypto.ts` encrypts each token with AES-256-GCM and a fresh random IV.
  An altered value fails to decrypt instead of returning something wrong.
- Decrypt only immediately before calling Plaid. Never return a token from an API
  route, log it or put it in an error.
- **Losing the keys loses every connection**: tokens cannot be recovered and
  people must reconnect. Keep a copy outside the hosting provider.

**Rotating a key:** add a higher version beside the old one
(`1:<old>,2:<new>`) and deploy. New tokens use version 2 and old ones stay
readable. Remove version 1 only when no row in `bank_connections` or
`bank_token_revocations` has `key_version = 1`. There is no re-encryption job yet;
phase 2 of the plan covers it.

## Plaid client

`plaidRequest()` in `plaid.ts` is a small wrapper over `fetch` with a pinned API
version and a 20 second timeout. It throws `PlaidError`, which holds Plaid's error
codes and request id and is safe to log. We don't use Plaid's SDK because its
errors carry the whole request, including the secret and access token.

## Tables

Defined in `src/db/bank-schema.ts`; columns are in
[`er-diagram.md`](er-diagram.md#bank-sync-plan-040).

- **`bank_connections`**: one bank sign-in, covering one or more `accounts`.
- **`bank_transactions`**: what the bank reported, separate from the ledger row the
  person edits.
- **`bank_pending`**: purchases the bank has not posted yet, for display only. See
  [Pending purchases](#pending-purchases).
- **`bank_token_revocations`**: tokens still to be revoked at Plaid. It has no user
  reference, so it survives account deletion without keeping details about anyone.

| When this is deleted | What happens                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| A ledger transaction | Its bank record stays, so a sync does not add the purchase again                            |
| A connection         | Accounts, transactions and bank records stay; the account is unlinked. Pending purchases go |
| The Sprout account   | All bank data goes; pending revocations stay until Plaid confirms                           |

Each sync also keeps the logos of the stores in it: see [`merchant-logos.md`](merchant-logos.md).

## Accounts page

`/accounts`, in Personal only (`src/components/accounts/`, plan 042). Only people with bank
sync see a way to it, and anyone else who opens the address goes Home. If the feature is
switched off, someone with a bank left keeps the page, to disconnect.

- Accounts are listed as **Chequing**, **Savings** and **Credit cards** (`accountKind`). The kind
  is Plaid's `subtype`, saved when an account is connected and with each read of balances. One
  that is neither, or connected before the kind was kept and not synced since, is under **Cash**.
- Desktop shows the list beside the activity, pending first, in the same rows as Transactions. It
  opens on **All activity**, where each row names its account, as on desktop Transactions (`RowAccounts` in
  `src/components/shared/row-account.ts`), until one is chosen. A phone opens either on its own
  screen (`accountDetail`). With one account there is no All activity.
- An account without activity, as savings often are, gets a short card (`NoActivity`) that says
  what would appear and from which date.
- Until any account has activity (`quiet` in `useAccountActivity`), the page is only the accounts
  and balances with that same line. There is no All activity, and accounts do not open.
- A pending purchase saved without its account is under All activity only.
- The activity is the ledger rows whose `bankAccount.id` is that account, already loaded in
  the browser, and the purchases a group holds instead. One someone deleted or never added is
  not there, so the list is not a bank statement.
- **Held by a group** (`group-purchases.ts`, `GET /api/bank-sync/group-purchases`): moving a
  purchase to a group, or answering **Group expense** or **Group repayment** in
  [Check these](#check-these), takes it out of Personal and marks the bank's record `dismissed`.
  Accounts still lists it, with the bank's merchant, amount and date, and the group's name where
  others have a category. It opens nothing and adds to no day total, because Personal counts at
  most the person's share. The share itself has no bank account, so it is not listed as well.
- Which group is worked out on each read (`groupRecordFor`) and never stored: the same amount, or
  the same merchant if the amount was changed there, within four days. If the group's record was
  deleted, given another payer or moved further in time, the purchase is not listed.
- **Manage banks** opens [Settings → Banks](#settings--banks), where banks are looked after.
- A bank in `needs_reconnect` has an alert with **Reconnect** at the top of the page. It gives
  the date its balances are from.
- With no account yet, the page shows the Banks section itself, so the first bank can be
  connected from here.
- After disconnecting, the account leaves the page. Its purchases stay in Transactions.
- `useBankSync` keeps the banks in the store, so the sidebar, Settings and this page agree. It
  asks again whenever the app comes back into view.

People get there from the desktop sidebar, an account in Settings → Banks, the reconnect alert
and What's new. All but the sidebar give the page a **Back** button to where the person was
(`AccountsReturn`, `src/lib/return-link.ts`).

### Settings → Banks

`BankList.tsx`. Each bank is a card with its accounts and balances, when a sync last worked,
and **Manage** (`ManageBank.tsx`): its state, start date, Reconnect when needed, and Disconnect.
**Connect a bank** is below. It is apart from **Siri & WhatsApp**, which add records another way.

Choosing an account opens its purchases, and Back returns here. Desktop goes to Accounts; a phone
puts `accountDetail` over Settings without changing the address. `BanksReady` and `BankNotices`
are shared with Accounts.

### Balances

`balances.ts`, stored in `accounts.current_balance_cents` and shown only on Accounts and in
Settings → Banks.

- **Agreement comes first.** `bank_connections.balances_accepted_at` records it. The consent
  note covers it for new banks (the browser says so with `balances: true`, since an older
  installed app shows a note that does not). Banks connected earlier get **Show balances** with
  the same wording; `POST /api/bank-sync/balances` then records it and syncs. Until then
  nothing is asked for or stored.
- **Read with every sync** from `/accounts/get`, which is free, and saved in the same database
  transaction, so `last_synced_at` is their date. The `/transactions/sync` reply has balances
  too, but only of accounts with something new. The paid call, `/accounts/balance/get`, is not
  used.
- **They can be a day behind the bank's app**, because Plaid caches them. Each account says when
  it was updated, and there is no Refresh button.
- It is the **current** balance. On a card, positive is money **owed** and negative is a
  **credit**. When the bank gives none, or reading it failed, the page shows a dash and never
  $0. A failure does not hold back purchases.
- Each kind of account has a total, left out unless every balance in the group is
  known. There is no combined total, because Sprout knows only the accounts someone connected.
- They will not equal the purchases listed, which begin at the start date.
- **The eye** (`BalanceEye`) turns every balance and total into `$****`, the same for every
  amount, for when someone is nearby. It is a device preference (`src/lib/hidden-balances.ts`),
  shown by default, and only hides them on screen.
- **Information only.** Never use them in a budget, report, export, alert or AI request, or show
  them to a group. Disconnecting deletes them.

## Connecting

In [Settings → Banks](#settings--banks), with **Connect a bank**, on phone and desktop. The
steps are in `src/components/accounts/useBanks.ts`.

1. Connect first opens a note (`BankConsent.tsx`) on what Plaid and Sprout receive, what may
   go to AI, who can see it and how to leave. Nothing reaches Plaid before **Continue**.
   Only agreement to [balances](#balances) is recorded. Reconnecting does not show the note again. Update it whenever
   bank sync stores or shares something new.
2. `POST /api/bank-sync/link-token` creates a short-lived token and the browser opens
   Plaid's window with it. Plaid's script loads from Plaid only when someone presses
   Connect.
3. `POST /api/bank-sync/connections` exchanges the one-time result for the access token
   on the server and stores it encrypted **before anything else**, with status
   `choosing`. If it cannot be stored, access is ended at once.
4. `GET` and `POST /api/bank-sync/connections/[id]/accounts` list the accounts, then save
   the choice and start date. The server checks the choice against Plaid's own list. A
   confirmation repeats the date first, since it defaults to today and cannot be changed
   later.

Someone who leaves at step 4 sees the choice again next time. After a day it is
cancelled and its access ended.

- Only CAD deposit and credit card accounts can be chosen. Plaid counts GICs and money
  market accounts as deposits, so those appear too. Loans and investments cannot be chosen.
- By default Plaid's own window shares every account at the bank, and the choice in Sprout
  comes after. Whether people can pick accounts in Plaid's window is an Account Select
  setting in the Plaid dashboard, not in this code.
- The start date is today unless changed, and can be up to 90 days ahead, for example to
  begin fresh next month. Purchases made before it are never added, even if the bank posts
  them later.
- It can also be up to 90 days back. Plaid fixes the amount of history when a
  bank is connected, so raising `HISTORY_DAYS` affects new connections only.
- An account that is already connected shows **Already connected** and cannot be chosen: a
  second copy would report every purchase again under new ids. It is recognized by bank,
  name, type and last digits, among the person's own connections. Other accounts at the same
  bank can still be connected.
- After disconnecting, connecting a bank again continues its earlier accounts when bank, name, type and last
  digits all match, instead of adding duplicates.

### Banks with their own sign-in

Many banks sign people in on their own site. Plaid opens that in a pop-up, which needs
no setup. Some phone browsers cannot use a pop-up and leave Sprout instead. To bring
those people back, set `PLAID_REDIRECT_URI` to the address of the Settings page (such as
`https://www.sprout-money.ca/settings`) and add the same address under **Allowed redirect
URIs** in the Plaid dashboard. Plaid requires HTTPS, except for `http://localhost` in the
sandbox. This has not been tried in the installed phone app yet.

Settings notes the exact address, which Plaid must be told (`holdBankReturn` in `plaid-link.ts`),
and opens its Banks section, which finishes the connection.

### Buttons

Connect, Reconnect, Save, Cancel, Retry and Disconnect use the shared `action-button` class
([design system](design-system.md#action-buttons-on-phones)). Disconnect has the red
outline of other destructive actions.

## Syncing

`src/lib/bank-sync/sync.ts`. A connection syncs:

- right after its accounts are chosen. Plaid sends no news until this has happened, and
  often has nothing ready yet, in which case the first transactions come with the first
  webhook;
- when Plaid calls `POST /api/bank-sync/webhook`;
- daily, from `GET /api/cron/bank-sync`, because a webhook can be missed.

Each sync:

1. **Claims the connection** by setting `sync_locked_until` two minutes ahead, longer than
   a request may run. A crashed sync frees itself when that passes.
2. **Reads every page** from the saved cursor. If Plaid says the data changed meanwhile, it
   discards them and starts over from the same cursor.
3. **Converts and categorizes**: the person's rule, their history, then AI (15 seconds at
   most; otherwise the purchase stays uncategorized).
4. **Saves the changes and the new cursor in one database transaction**, only if the lock is
   still its own. A failure therefore saves nothing and the next sync repeats it.

Failures store Plaid's code in `last_error_code`. `ITEM_LOGIN_REQUIRED` also sets
`needs_reconnect`; the next sync that works sets `active` again (see
[Reconnecting](#reconnecting)). The daily job starts no
new sync after 25 seconds and takes the least recently attempted banks first. Its reply
counts those left over as `remaining`; if that is regularly above zero, run it more often.

### Webhook

`webhook.ts` accepts a request only when its `Plaid-Verification` token is signed with
`ES256` by a key Plaid confirms, is under five minutes old, and holds the hash of the exact
body received. The body is used only to find the connection; transactions always come from
Plaid. Plaid waits 10 seconds, so the sync runs after the reply. A 5xx makes Plaid send it
again, which is why a connection already syncing answers 503.

### Converting

`convert.ts`, the only place that handles Plaid's decimals and opposite sign.

- People can opt in to an alert when a sync brings something new. See
  [Bank alerts](push-notifications.md#bank-alerts).
- Skipped: pending (see [below](#pending-purchases)), not CAD, zero, before the start date, and accounts that were not chosen.
- The date is the day of the purchase, or the posting day if the bank gives no other.
- Plaid's category marks moves between someone's own accounts (including savings and
  investments) and borrowed money as `transfer`, and card, loan and mortgage payments as
  `payment`. Both stay out of the budget, as in a CSV import. Cash withdrawals, deposits,
  wires and payments to people count as spending or income.
- Money into a **credit card** that is not a payment is a refund (`reimbursement`). Money
  into a chequing or savings account is income, so a refund to a debit card has to be
  changed by hand.
- Rows have `source = 'bank'` and `external_id = 'plaid:<id>'`.

### Bank badge

What the bank reported carries a small bank badge on its category icon, on phone and desktop
rows and in the category detail list (`TxnSymbol`). Opening it names the account, for example
"Bank account: Chequing 1234" (`BankAccountLine`).

- The transactions API adds `bankAccount` (id, name and last digits) to every row that has a bank
  record, so entries the person typed and Sprout matched get the badge too. It is not read from
  `source`, which matched entries don't have.
- It stays after disconnecting, and goes away if the bank withdraws a purchase that only
  matched a typed entry.
- A group share keeps its group's badge, since both use the same corner. Its editor still names
  the account.
- Pending purchases have a clock instead. Calendar and Home's recent list show neither badge.

### Pending purchases

Shown in Personal's transaction list under **Upcoming**, marked **Pending**, on phone and
desktop (`pending.ts`, `useBankPending`, `PendingRow`).

- Each remembers its account, for the [Accounts page](#accounts-page). Rows saved before
  `account_id` existed have none and appear in Transactions and under All activity, not under an account, until they post.
- They are **not in the ledger**: no total, budget, report, export or alert includes them, and
  they cannot be opened or selected. The amount can still change and some never happen.
- Each sync replaces what it reports. Plaid removes a pending purchase when it posts, under a
  new id, and the posted one then arrives as any new transaction.
- Left out: before the start date, not CAD, and accounts that were not chosen. They are also
  hidden while the bank needs a new sign-in or the feature is off, since nothing would clear
  them.
- The list shows them only in date order, for the current month or all dates, and without
  filters, search or selection, which they have nothing to match.
- Some banks do not share pending purchases. Those already pending when this was released were
  skipped by earlier syncs, so they appear only once the bank changes or posts them.

### When the bank changes something

`changes.ts` decides and `save.ts` writes.

| Bank says                         | Sprout does                                                          |
| --------------------------------- | -------------------------------------------------------------------- |
| Amount or date changed            | Updates it, unless the person changed that field                     |
| Name changed                      | Nothing in the ledger                                                |
| Removed, row untouched            | Deletes the row                                                      |
| Removed, row edited               | Keeps it and asks in [Check these](#check-these)                     |
| Removed, matched an entry of ours | Only drops the bank record                                           |
| Anything, row deleted by them     | Nothing: the bank record remembers it, so the purchase stays deleted |

"Edited" is read from timestamps: sync gives a ledger row and its bank record the same
`updated_at`, and any other change moves only the row's. **Code that updates `transactions`
must set `updatedAt`** when a person changes a row, as it does now, or an edited row could
be deleted. Choosing a
category counts as an edit.

## Duplicates

`match.ts` holds the rules, `candidates.ts` finds what to compare with, and `save.ts` acts on
the result in the same database transaction as the sync.

A new bank transaction is compared with entries in Personal from four days before to four
days after it. Entries another bank transaction already stands for are left out, and so are
shares copied from a group.

| What is found                                                                  | Sprout                                  |
| ------------------------------------------------------------------------------ | --------------------------------------- |
| Same amount and merchant, one entry (or one on the same day)                   | Links them; the entry stays as it is    |
| Same amount, but another merchant or several possible entries                  | Asks                                    |
| Same merchant, bank amount up to 30% higher (a tip)                            | Asks                                    |
| Same amount as a group expense they paid, or a repayment they sent or received | Asks, unless a Personal entry is linked |
| Nothing                                                                        | Adds it                                 |

Merchants match when their `merchantKey`s are equal or one contains the other. One entry can
stand for only one bank transaction. Transfers and card payments are never asked about:
they count toward nothing, so a second copy does no harm.

**New ids for the same purchase.** Plaid gives every transaction a new id when a bank is
connected again, and sometimes when it replaces one. A new transaction therefore takes over
an earlier record on the same account with the same amount: on the same day for a record
from an earlier connection, or within four days for one removed in the same sync. Edits,
answers and deletions carry over.

### Check these

An alert on Personal's Home and Transactions, shown only while something needs an answer. It
opens a list. The code is in `src/components/shared/bank-review/` and `review.ts`.

| Question                                            | Answers and what they do                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| New, may be an entry in Personal                    | **Same purchase** links it, using the bank's amount for a tip. **Keep both** adds it |
| New, may be group money                             | **Group expense** or **Group repayment** leaves it out. **Keep both** adds it        |
| In Personal, and a group expense was recorded later | **Group expense** deletes it, after confirmation. **Keep both** leaves it            |
| Removed by the bank after they edited it            | **Keep it**, or **Delete** after confirmation                                        |

**Several at once.** Two or more clear group expenses are listed first, ticked, under one
button with one confirmation (`BankReviewLikely.tsx`). Unticked ones stay in the list or can be
kept there. `clearlyGroupExpense` in `match.ts` decides, and a wrong answer would hide real
spending, so all of this must hold:

- it is a purchase, with the same amount and merchant as a group expense they paid;
- nothing else in Sprout could be it;
- no other bank transaction, answered or not, could be that same group expense. With two
  identical coffees and one group expense, both are asked about one by one.

Each is saved in its own database transaction and only if the group expense that was shown still
matches. The rest are saved even when one fails, and the failed ones stay in the list.

For every question:

- A new transaction is **not in Personal, and not in any total, until it is answered**.
- Possible matches are worked out whenever the list is read, never stored. If they have all
  gone, the answers are **Add to Personal** and **Leave out**.
- The answer is checked against the current question first. A stale one gets a 409, and the
  list reloads.
- Group expenses recorded after the sync are looked for among the last 60 days, unless the
  person changed the amount or excluded the row.
- Group data is only read, never changed.

Bank purchases never sync to a group. To put one there, use
[Move to group](group-share-to-personal.md#move-to-group).

`GET /api/bank-sync/review` lists the questions and `POST /api/bank-sync/review/[id]` takes
`{"action": "same", "transactionId": …}`, `{"action": "keep"}` or `{"action": "leaveOut"}`.
`POST /api/bank-sync/review` takes `{"covered": [{"id": …, "matchId": …}]}`, at most 100, and
returns how many `failed`. All work with the flag off, so transactions already received can still be answered.

`bank_transactions.state`:

| State       | Meaning                                                                |
| ----------- | ---------------------------------------------------------------------- |
| `linked`    | Has a row in Personal, or had one that the person deleted              |
| `review`    | Waiting in Check these                                                 |
| `dismissed` | Left out of Personal, or moved to a group                              |
| `kept`      | In Personal, and they said it is separate from a matching group record |

Importing a statement for a connected account runs the reverse check; see
[`csv-import.md`](csv-import.md).

## Reconnecting

Banks sometimes ask for a new sign-in, for example after a password change. The
[Accounts page](#accounts-page) then says so and offers **Reconnect** (`reconnect.ts`).

| `status`          | Means                                             | How it gets there                                                          |
| ----------------- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| `needs_reconnect` | Syncing has stopped                               | A sync fails with `ITEM_LOGIN_REQUIRED`                                    |
| `expiring`        | Syncing works, but the bank ends access in a week | Plaid sends `PENDING_DISCONNECT` (Canada, US) or `PENDING_EXPIRATION` (EU) |

1. `POST /api/bank-sync/connections/[id]/reconnect` creates a link token from the stored
   access token, which opens Plaid's window at that bank (Plaid calls this update mode).
2. When the window reports success, `PUT` on the same address asks Plaid for the accounts.
   Only if that works does the bank become `active`; a sync then fetches what was missed.

The access token stays the same, so nothing is exchanged. The connection, accounts, start
date and saved sync position carry on, and no transaction is read twice.

A bank can also recover by itself. Plaid's `ITEM: ERROR` and `LOGIN_REPAIRED` webhooks both
just start a sync, which records whatever is true by then, so a late or repeated webhook does
no harm. A sync that works clears `needs_reconnect` but not `expiring`, which only a new
sign-in clears.

On phones that leave Sprout for the bank's site, the browser keeps the connection's id next
to the link token, so the return finishes the right one.

Reconnect is hidden, and its routes answer 404, while the feature is off.
**The alert.** While a bank is in `needs_reconnect`, Personal's Home and Transactions show
"… needs a new sign-in", which opens Accounts (`BankSignInAlert.tsx`). It can be
dismissed on that device until the bank next stops: a dismissal is kept as the connection
and its last sync, which only moves after reconnecting. Accounts and Settings → Banks keep
showing it, because purchases are still missing. It checks again whenever the app comes back into view, since an installed app is
rarely opened anew. An `expiring` bank still syncs, so only Settings → Banks mentions it.

## Disconnecting

`DELETE /api/bank-sync/connections/[id]` and account deletion do the same thing:

1. In one database transaction, delete the connection and put its encrypted token in
   `bank_token_revocations`.
2. Ask Plaid to end access, then delete the queued token.

If Plaid is down, the bank still disconnects for the person and the token stays queued.
`GET /api/cron/bank-sync`, run daily by `.github/workflows/bank-sync.yml`, retries it,
cancels unfinished connections and syncs every bank. It uses the same `SPROUT_APP_URL` and
`SPROUT_CRON_SECRET` as notifications.

## Going live

Use the `www` address everywhere: `sprout-money.ca` only redirects to it, so Plaid's webhooks
and bank sign-ins would not reliably arrive.

Everything runs on the live site; local development refuses production keys. In order:

1. **Plaid:** get production access (the Trial plan is enough for ten connections, ever) and
   check that the bank is available in Canada. Under **Allowed redirect URIs**, add
   `https://www.sprout-money.ca/settings`.
2. **Vercel, Production only:** set `PLAID_CLIENT_ID`, the production `PLAID_SECRET`,
   `PLAID_ENV=production`, a new `BANK_TOKEN_KEYS` with a copy kept elsewhere,
   `PLAID_WEBHOOK_URL=https://www.sprout-money.ca/api/bank-sync/webhook` and
   `PLAID_REDIRECT_URI=https://www.sprout-money.ca/settings`. Set them before deploying, or
   redeploy afterwards.
3. **GitHub:** the daily job needs `SPROUT_APP_URL` and `SPROUT_CRON_SECRET`, which
   notifications already use.
4. **Merge to `main`.** The deploy creates the tables.
5. **Neon, production branch:** set `bank_sync` to `invited` and invite one person
   ([how](feature-flags.md)).
6. Connect one bank with one account, starting today or later. Within a few days compare
   Sprout with the bank's own list, then add more.

To stop, set the flag to `off`: syncing pauses and people can still disconnect.

## Trying it on localhost

Checked against Plaid's sandbox on 2026-12-24 with its Tartan-Dominion test bank: connect,
choose accounts, disconnect (Plaid then answers `ITEM_NOT_FOUND`), and connect again
without duplicate accounts. Syncing was checked the same way with a throwaway database:
the first sync was empty, the next brought every posted transaction in the chosen accounts,
repeating it added nothing, and transactions created in the sandbox arrived.

Duplicates were checked there too: a typed purchase was linked, one under another name and
one with a tip were asked about, and disconnecting and connecting the bank again added
nothing twice.

Reconnecting was checked through Plaid's window on 2026-12-25: a reset login
(`/sandbox/item/reset_login`) stopped syncing, and Sprout refused to call it fixed before
Plaid did. After signing in again, the same connection continued, a purchase made meanwhile
arrived, and nothing was added twice.

**Not tried yet:** banks with their own sign-in page, and a webhook delivered by Plaid
itself, which needs a public address. The signature check is tested with our own keys.

1. Put the four settings above in `.env.local`, with `PLAID_ENV="sandbox"`.
2. Turn the `bank_sync` flag on for your account ([how](feature-flags.md)).
3. Restart the dev server and open Accounts in the sidebar.
4. Choose any bank. Plaid's sandbox accepts the username `user_good` and password
   `pass_good`. Never type a real bank password in the sandbox.
5. Plaid cannot reach localhost, so fetch transactions by calling
   `/api/cron/bank-sync` with your `CRON_SECRET`, about a minute after connecting.

## Tests

The unit, route, `AccountList`, `BankSignInAlert` and `BankReview` tests run with `npm run test`.
`schema`, `connections`, `sync` and `review.integration.test.ts` cover the deletion rules,
connecting, reconnecting, disconnecting, syncing, duplicates and Check these against simulated Plaid
replies. Like the group suites, they run only with `GROUP_TEST_DATABASE_URL` pointing at a
`sprout_groups_test_N` database.
