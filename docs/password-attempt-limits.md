# Password attempt limits

Every place that checks a password goes through `limitPasswordCheck()` in
[`passwordAttempts.ts`](../src/lib/auth/passwordAttempts.ts): login, and in
Settings changing the password, deleting the account and linking Google. Settings
routes reach it through `verifyUserPassword()` in
[`reauth.ts`](../src/lib/auth/reauth.ts). A new password check must use one of
these rather than calling `verifyPassword()` directly.

## Limits

All limits cover the last 15 minutes.

| Counted by                      | Wrong tries | Why                                  |
| ------------------------------- | ----------- | ------------------------------------ |
| One account from one connection | 5           | Someone guessing, or mistyping       |
| One connection, all accounts    | 30          | One source trying many accounts      |
| One account, all connections    | 50          | Many sources trying the same account |

The last limit is high on purpose: reaching it also keeps the real owner out of
the login page for a while.

## Behaviour

- A blocked request gets HTTP 429 with `Retry-After` and `retryAfterSeconds`, even
  when the password is right. The form shows the wait in the user's language
  (`auth.tooManyAttempts`, via
  [`passwordError.ts`](../src/lib/auth/passwordError.ts)).
- Blocked tries aren't recorded, so retrying doesn't extend the wait.
- Unknown emails are counted and answered exactly like real ones.
- A correct password forgets that account's tries from that connection only.
  Otherwise the owner signing in would give an attacker new guesses.
- Login and Settings are counted apart, so a stranger at the login page can't stop
  a signed-in owner from using Settings. The per-connection limit covers both.
- Resetting the password by email ends any block on the account, except one caused
  by the connection's own total. Google sign-in isn't affected by these limits.
- Accounts without a password aren't counted in Settings; there is nothing to guess.

## Storage

`password_attempts` holds SHA-256 hashes of the account key and client address and
a time, never the raw values, the password or the result. Expired rows are removed
during later password checks.

A try is recorded **before** the password is checked, under per-account and
per-address transaction locks. Counting afterwards would let many simultaneous
guesses through. The address comes from `x-forwarded-for`, which Vercel sets
itself. Hosting elsewhere needs a proxy that overwrites that header.

## Tests

`node scripts/test-groups-db.mjs password-attempts` runs the limits on a temporary
PostgreSQL database, including simultaneous guesses and window expiry.
