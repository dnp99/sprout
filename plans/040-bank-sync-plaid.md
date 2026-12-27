# 040 — Bank sync with Plaid

**Status:** approved; phase 1 steps 1 to 5 built · **Created:** 2026-12-24

## Goal

Let someone connect a bank or card so new transactions arrive in their Personal
ledger without typing or importing a file. Ship it first as a private,
invite-only beta, then to everyone. Bank sync stays optional: typing, capture and
CSV import keep working exactly as they do now.

## Decisions

| Topic            | Decision                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Audience         | Private beta first, everyone later (agreed)                                               |
| Ledger           | Personal only. Bank data never enters a group on its own                                  |
| New transactions | Added straight away; only possible duplicates wait for an answer                          |
| Pending charges  | Shown under Upcoming, outside every total, until the bank posts them (changed 2026-12-25) |
| History          | The person picks a start date when connecting; default is today                           |
| Edits            | Sync never overwrites a name, category or note                                            |
| Disconnecting    | Past transactions stay; Plaid access is revoked                                           |
| Currency         | CAD accounts only, because Sprout displays CAD only                                       |

Approved 2026-12-24. The open questions at the end are still open.

## What people see

**Connect.** Settings → Connected apps gains a **Banks** section, visible only
to beta members. Connect opens Plaid's own window; Sprout never sees the bank
password. The person then chooses which accounts to sync and a start date.

**Everyday use.** Bank transactions look like any other, marked with a small bank badge, and name their account when opened.
Categories are chosen in the existing order: their rule, their history, then AI.

**Possible duplicates.** A "Check these" list shows the bank transaction beside
the one already in Sprout, with **Same purchase** and **Keep both**. Until
answered, the bank transaction is not in the ledger and counts toward nothing.

**Reconnect.** When a bank needs a new sign-in, its row says so and offers
Reconnect. Existing transactions are unaffected.

**Disconnect.** Uses the shared `ConfirmAction` and states that transactions stay.

The placement and layout above need the user's OK before UI work starts. The
section covers phone and desktop and all three appearances.

## Data model

Two main tables and a small revocation queue; `accounts` gains two nullable
columns. Migrations are generated
with `npm run db:generate`, never written by hand.

**`bank_connections`**: one row per Plaid Item.

- `user_id` (cascade), `plaid_item_id` (unique), `institution_name`
- `access_token_encrypted`, `key_version`
- `cursor`: the last fully saved sync position
- `status`: `choosing` | `active` | `expiring` | `needs_reconnect`
- `start_date`, `last_synced_at`, `last_error_code`, `sync_locked_until`

**`accounts`**: add `bank_connection_id` (set null) and `plaid_account_id`
(unique when set). Accounts are matched by Plaid id, not by name as CSV import
does, because two banks can both have a "Chequing".

**`bank_transactions`**: what the bank said, kept apart from what the person sees.

- `account_id`, `plaid_transaction_id` (unique)
- bank name, amount in signed cents, date
- `transaction_id` (set null): the ledger row it produced or matched
- `created_ledger_row`: whether sync made that row or matched an existing one
- `state`: `linked` | `review` | `dismissed`

This separate record is what lets sync remember a transaction the person deleted
(so it does not come back), notice their edits, and undo a wrong match.

## Sync

1. Plaid sends `SYNC_UPDATES_AVAILABLE`. The webhook verifies it, responds
   quickly, then syncs. A daily job also syncs every connection, since we should
   not rely on every webhook arriving.
2. Take a short lock so two syncs of one connection cannot overlap.
3. Call `/transactions/sync` from the saved cursor until `has_more` is false. If
   Plaid reports `TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION`, restart from the
   cursor of the first page.
4. Save all changes **and** the new cursor in one database transaction. A crash
   then repeats the sync harmlessly instead of skipping data.

`/transactions/sync` must be called once right after connecting; Plaid does not
send update webhooks for a connection until then.

**Converting a transaction**

- Plaid sends decimals where positive means money out. Convert to integer cents
  and flip the sign once, in one tested function.
- Use `authorized_date`, falling back to `date`, stored at UTC noon like other
  date-only entries.
- Skip pending rows, rows before the start date and non-CAD rows.
- Work out transfers and card payments from Plaid's category as well as
  `classify()`. The name-based check alone would miss many, and a missed card
  payment counts the same spending twice.
- Refunds arrive as money in. `classify()` would call them income, so a refund on
  a card must be handled explicitly, as the existing `reimbursement` kind, rather
  than inflating income.

**When the bank changes something**

| Bank says                    | Sprout does                                            |
| ---------------------------- | ------------------------------------------------------ |
| Amount or date changed       | Update it, unless the person changed that field        |
| Removed, row untouched       | Remove the ledger row that sync created                |
| Removed, row edited by hand  | Keep it and add it to "Check these"                    |
| Removed, was a matched entry | Unlink only; never delete something the person entered |

## Duplicates

Today's matcher (`src/lib/import/reconcile.ts`) needs the exact amount within
four days, and compares only against WhatsApp and Siri entries. Bank sync must
also compare against typed entries and earlier CSV imports.

- **Link automatically** when the amount is identical, the date is within four
  days, the merchant matches, and there is exactly one candidate.
- **Ask** when the amount is identical but the merchant differs or there are
  several candidates, or when the merchant matches and the bank amount is up to
  30% higher (a tip).
- **Otherwise add it.** Each existing entry can match only one bank transaction.

A linked entry keeps the person's name, category, note and amount. If they answer
"Same purchase" on a tip, Sprout uses the bank's amount.

CSV import needs the reverse check, so importing a statement for a connected
account does not add everything again.

### Group expenses

This is the largest accounting risk. Suppose Alex pays $100 for Maple House and
their share is $50. Sprout can already add the $50 share to Alex's Personal
ledger; the bank would then add the full $100, showing $150 of spending.
`docs/group-share-to-personal.md` already lists this problem for statement
imports, but automatic sync would make it routine.

**Beta behaviour:** when a bank transaction matches the full amount of a group
expense that member paid, put it in "Check these" with **This is the group
expense** (built as "Group expense"). That records the bank transaction as handled and leaves only the share
in Personal. Repayments between members need the same treatment.

## Security

- Access tokens are encrypted with AES-256-GCM. The key is an environment
  variable, separate per environment, with a version so it can be rotated.
- Tokens never reach the browser, logs, analytics or error messages.
- Webhooks: accept only `ES256`, check the signature against Plaid's key, reject
  anything older than five minutes, and compare the hash of the **raw** body. Use
  a maintained JWT library. Reject when configuration is missing.
- Every route checks that the connection belongs to the signed-in person, and
  beta access is checked on the server, not just hidden in the UI.
- Request only the Transactions product. Bank data is never sent to analytics.
  Merchant names may go to the existing AI categorizer, which the consent text
  must say.
- Deleting a Sprout account must also revoke Plaid access. Deleting the user
  removes the only copy of the token, so revoke first; if Plaid is unavailable,
  keep just the encrypted token in a small retry queue with no user details.

## Phase 1: private beta

Uses Plaid's free Trial plan: 10 production connections in total, and removing one
does **not** free its slot. All development therefore uses Sandbox. Trial is only
for new US/Canada Plaid teams without existing production access.

1. **Foundation (built).** Schema, encryption, Plaid client, a `bank_sync` feature flag, environment
   variables. With no Plaid keys the feature is absent, as with Google sign-in.
2. **Connect and disconnect (built and checked in Plaid's sandbox).** Link flow, bank redirect, account choice, start
   date, account deletion. Test in the installed phone app early: Plaid documents
   mobile browsers but we found no guidance for installed web apps.
3. **Sync engine (built and checked in Plaid's sandbox).** Conversion, webhook, daily job, changes and removals. Written
   as pure functions with unit tests, plus database integration tests.
4. **Duplicates (built and checked in Plaid's sandbox).** Matching, "Check these", group expenses, the CSV check. Also cover a
   bank that is disconnected and connected again with an overlapping start date: Plaid
   gives every transaction a new id, so the overlap would be added twice.
5. **Reconnect (built and checked in Plaid's sandbox).** Handle `ITEM_LOGIN_REQUIRED`, `PENDING_DISCONNECT` and
   `LOGIN_REPAIRED`. Reconnecting keeps the same access token.
6. **Real accounts (built; first real bank connected 2026-12-25).** Connect the first household bank only after 1 to 5 pass in
   Sandbox. Beta members see a plain consent note before connecting.

Interface text ships in English and French from the start, as the i18n check
requires. Each step ships with its docs: a new `docs/bank-sync.md`, plus
`docs/er-diagram.md`, `docs/csv-import.md` and `docs/group-share-to-personal.md`.

### Before moving to phase 2

Over at least one full month with real accounts:

- every posted transaction in the synced accounts appears once, checked against
  a bank statement;
- no transfer or card payment counted as spending;
- no group expense counted twice;
- at least one real reconnect and one disconnect completed;
- few enough "Check these" questions that beta members don't find them a chore.

## Phase 2: everyone

- **Cost.** Transactions is billed monthly per connection, until it is removed.
  Rates appear only in Plaid's dashboard. Decide then whether bank sync is free,
  limited or paid, and whether to disconnect inactive accounts.
- **Plaid approval.** Full production access needs company details, Plaid's
  agreement and its security questionnaire. Connections made on Trial become
  billable after upgrading.
- **Public wording.** The landing page says "Free, with no bank login" in the page
  description, `Hero.tsx` and `Details.tsx`. Change it to say bank login is
  optional. `legal-pages.ts` needs updated privacy, security and deletion copy;
  get it reviewed. None of this changes during the beta.
- **Operations.** Failure alerts, per-person connection limits, encryption key
  rotation, and launch by setting the `bank_sync` flag to `everyone`.

## Not included

Balances, net worth, investments, bank sync for groups, and moving money.
Balances are now planned separately in [042](042-accounts-page.md).

## Open questions

1. Is waiting for posted transactions acceptable, given purchases may appear a few
   days late?
2. Is asking about group expenses right for the beta, or should Sprout settle an
   exact match on its own?
3. Which banks will the beta use? Check each is available in Plaid Canada before
   starting, since that decides whether the beta is worthwhile.

## Sources

Plaid docs, read 2026-12-24:
[Transactions](https://plaid.com/docs/api/products/transactions/),
[webhooks](https://plaid.com/docs/transactions/webhooks/),
[webhook verification](https://plaid.com/docs/api/webhooks/webhook-verification/),
[update mode](https://plaid.com/docs/link/update-mode/),
[OAuth](https://plaid.com/docs/link/oauth/),
[billing](https://plaid.com/docs/account/billing/). Plaid
retries a webhook for up to 24 hours unless it gets a 2xx or most 4xx replies. A pending
charge that posts arrives as a new transaction, with the pending one listed as removed.
