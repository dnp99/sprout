# Feature flags

Flags switch an unfinished or risky feature on and off without a deploy. They live
in the database and are edited by hand in Neon; there is no admin screen. A change
applies from the next request.

## Modes

| Mode       | Who has the feature                        |
| ---------- | ------------------------------------------ |
| `off`      | Nobody                                     |
| `invited`  | Only people listed in `feature_flag_users` |
| `everyone` | Everybody                                  |

Invitations are kept, but ignored, in `off` and `everyone`. Switching back to
`invited` therefore restores the same beta group. A flag with no row, or one that
cannot be read, is off.

Each database has its own flags, so check which Neon branch is selected before
changing one: `main` is production.

## Changing a flag in Neon

Use the SQL Editor (the Tables view also works).

Create a flag, or change its mode:

```sql
insert into feature_flags (key, mode, description)
values ('bank_sync', 'invited', 'Connect a bank through Plaid')
on conflict (key) do update set mode = excluded.mode;
```

Invite someone by the email on their Sprout account. This should report one row;
zero means no account has that email or they are already invited:

```sql
insert into feature_flag_users (flag_key, user_id)
select 'bank_sync', id from users where lower(email) = lower('alex@example.com')
on conflict do nothing;
```

Remove an invitation:

```sql
delete from feature_flag_users
where flag_key = 'bank_sync'
  and user_id = (select id from users where lower(email) = lower('alex@example.com'));
```

See everything:

```sql
select f.key, f.mode, u.email
from feature_flags f
left join feature_flag_users i on i.flag_key = f.key
left join users u on u.id = i.user_id
order by f.key, u.email;
```

Invitations store the user id, so changing an email later moves nothing to someone
else. Sprout does not verify emails: confirm the person already has the account
before inviting that address.

## Flags

| Key         | Feature                   | When off                                                                                        |
| ----------- | ------------------------- | ----------------------------------------------------------------------------------------------- |
| `bank_sync` | [Bank sync](bank-sync.md) | No new connections or syncing. Transactions stay; disconnecting and account deletion still work |

## Using a flag in code

`hasFeature(flag, userId)` in `src/lib/feature-flags/repository.ts` is server-only.

- Check it in every API route of the feature. Hiding a button is not a gate.
- Add new keys to the `FeatureFlag` type and to the table above, and decide what
  "off" means for people already using the feature. They must always be able to
  leave it.
- Never put secrets in these tables; those stay in environment variables.
- Delete a flag and its checks once the feature is permanently on for everyone.
