# Bank sync

Optional bank sync for the **Personal** ledger, through Plaid. Design and phases:
[`../plans/040-bank-sync-plaid.md`](../plans/040-bank-sync-plaid.md).

**Built so far: the foundation only.** The tables, token encryption, beta gate
and Plaid client exist and are tested. No route or screen uses them yet, so
nobody can connect a bank.

## Configuration

All values are server-only. Never give them a `NEXT_PUBLIC_` name.

| Variable                  | Meaning                                                |
| ------------------------- | ------------------------------------------------------ |
| `PLAID_CLIENT_ID`         | From the Plaid dashboard                               |
| `PLAID_SECRET`            | The secret for the environment below                   |
| `PLAID_ENV`               | `sandbox` or `production`                              |
| `BANK_TOKEN_KEYS`         | Encryption keys, `version:base64`, separated by commas |
| `BANK_SYNC_BETA_USER_IDS` | User ids allowed to use bank sync, separated by commas |

- If any of the first four is missing, bank sync is off for everyone. A value that
  is present but invalid throws, so a typo is not mistaken for "off".
- `PLAID_ENV=production` throws outside a production build. Plaid's Trial plan
  allows ten real connections in total and never frees a slot, so development
  must use the sandbox.
- Use a different `BANK_TOKEN_KEYS` value in each environment. Create a key with:

```sh
openssl rand -base64 32
```

## Beta access

`bankSyncFor(userId)` in `src/lib/bank-sync/access.ts` returns the configuration
for an invited person and `null` for anyone else. Every bank sync route must get
its configuration this way, never from `bankSyncConfig()` directly.

People are listed by user id because Sprout does not verify email addresses:
anyone could sign up with an invited one. An empty list invites nobody.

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

Account deletion does not queue revocations yet. Step 2 must add that **before**
anyone can connect a bank.

## Tests

`token-crypto.test.ts`, `access.test.ts` and `plaid.test.ts` run with
`npm run test`. `schema.integration.test.ts` checks the deletion rules above and,
like the group suites, runs only with `GROUP_TEST_DATABASE_URL` pointing at a
`sprout_groups_test_N` database.
