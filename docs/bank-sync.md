# Bank sync

Optional bank sync for the **Personal** ledger, through Plaid. Design and phases:
[`../plans/040-bank-sync-plaid.md`](../plans/040-bank-sync-plaid.md).

**Built so far:** connecting a bank, choosing accounts, disconnecting, and ending
access when a Sprout account is deleted. **No transactions arrive yet**; that is
step 3 of the plan, and the card says so.

## Configuration

All values are server-only. Never give them a `NEXT_PUBLIC_` name.

| Variable          | Meaning                                                |
| ----------------- | ------------------------------------------------------ |
| `PLAID_CLIENT_ID` | From the Plaid dashboard                               |
| `PLAID_SECRET`    | The secret for the environment below                   |
| `PLAID_ENV`       | `sandbox` or `production`                              |
| `BANK_TOKEN_KEYS` | Encryption keys, `version:base64`, separated by commas |

- `PLAID_REDIRECT_URI` is optional; see [Banks with their own sign-in](#banks-with-their-own-sign-in).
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
- **`bank_token_revocations`**: tokens still to be revoked at Plaid. It has no user
  reference, so it survives account deletion without keeping details about anyone.

| When this is deleted | What happens                                                          |
| -------------------- | --------------------------------------------------------------------- |
| A ledger transaction | Its bank record stays, so a sync does not add the purchase again      |
| A connection         | Accounts, transactions and bank records stay; the account is unlinked |
| The Sprout account   | All bank data goes; pending revocations stay until Plaid confirms     |

## Connecting

Settings → Personal capture → **Banks** (`src/components/settings/banks/`), on phone
and desktop.

1. `POST /api/bank-sync/link-token` creates a short-lived token and the browser opens
   Plaid's window with it. Plaid's script loads from Plaid only when someone presses
   Connect.
2. `POST /api/bank-sync/connections` exchanges the one-time result for the access token
   on the server and stores it encrypted **before anything else**, with status
   `choosing`. If it cannot be stored, access is ended at once.
3. `GET` and `POST /api/bank-sync/connections/[id]/accounts` list the accounts, then save
   the choice and start date. The server checks the choice against Plaid's own list.

Someone who leaves at step 3 sees the choice again next time. After a day it is
cancelled and its access ended.

- Only CAD deposit and credit card accounts can be chosen. Plaid counts GICs and money
  market accounts as deposits, so those appear too. Loans and investments cannot be chosen.
- By default Plaid's own window shares every account at the bank, and the choice in Sprout
  comes after. Whether people can pick accounts in Plaid's window is an Account Select
  setting in the Plaid dashboard, not in this code.
- The start date can be up to 90 days back. Plaid fixes the amount of history when a
  bank is connected, so raising `HISTORY_DAYS` affects new connections only.
- Connecting a bank again continues its earlier accounts when bank, name, type and last
  digits all match, instead of adding duplicates.

### Banks with their own sign-in

Many banks sign people in on their own site. Plaid opens that in a pop-up, which needs
no setup. Some phone browsers cannot use a pop-up and leave Sprout instead. To bring
those people back, set `PLAID_REDIRECT_URI` to the address of the Settings page (such as
`https://sprout-money.ca/settings`) and add the same address under **Allowed redirect
URIs** in the Plaid dashboard. Plaid requires HTTPS, except for `http://localhost` in the
sandbox. This has not been tried in the installed phone app yet.

### Buttons

Connect, Save, Cancel, Retry and Disconnect use the shared `action-button` class
([design system](design-system.md#action-buttons-on-phones)). Disconnect has the red
outline of other destructive actions.

## Disconnecting

`DELETE /api/bank-sync/connections/[id]` and account deletion do the same thing:

1. In one database transaction, delete the connection and put its encrypted token in
   `bank_token_revocations`.
2. Ask Plaid to end access, then delete the queued token.

If Plaid is down, the bank still disconnects for the person and the token stays queued.
`GET /api/cron/bank-sync`, run daily by `.github/workflows/bank-sync.yml`, retries it and
cancels unfinished connections. It uses the same `SPROUT_APP_URL` and
`SPROUT_CRON_SECRET` as notifications.

## Trying it on localhost

Checked against Plaid's sandbox on 2026-12-24 with its Tartan-Dominion test bank: connect,
choose accounts, disconnect (Plaid then answers `ITEM_NOT_FOUND`), and connect again
without duplicate accounts. Banks with their own sign-in page were not tried.

1. Put the four settings above in `.env.local`, with `PLAID_ENV="sandbox"`.
2. Turn the `bank_sync` flag on for your account ([how](feature-flags.md)).
3. Restart the dev server and open Settings → Personal capture.
4. Choose any bank. Plaid's sandbox accepts the username `user_good` and password
   `pass_good`. Never type a real bank password in the sandbox.

## Tests

The unit, route and `BanksCard` tests run with `npm run test`.
`schema.integration.test.ts` and `connections.integration.test.ts` cover the deletion
rules and the whole connect and disconnect flow against simulated Plaid replies. Like
the group suites, they run only with `GROUP_TEST_DATABASE_URL` pointing at a
`sprout_groups_test_N` database.
