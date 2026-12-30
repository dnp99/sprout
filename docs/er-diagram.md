# Sprout — Entity Relationship Diagram

Keep this in sync with [`../src/db/schema.ts`](../src/db/schema.ts). Money columns
are signed integer **cents**.

## Schema diagram

```
┌──────────────────────────────┐
│            users             │
│──────────────────────────────│
│ id (PK, uuid)                │
│ name                         │
│ email (unique)               │
│ currency         (default CAD)│
│ budget_cycle     (default monthly)
│ budget_pool_cents (default 0 = unset)
│ whats_new_seen_version (default 0)
│ personal_emoji   (nullable = 👤) │
│ visual_theme, color_mode, language (nullable = not chosen) │
│ category_icons, transaction_icon (nullable = default) │
│ category_set     (nullable = never asked) │
│ password_hash    (nullable)  │
│ google_subject   (unique, nullable) │
│ created_at, updated_at       │
└──────────────┬───────────────┘
               │ 1
        ┌──────┴──────────────┬─────────────┬──────────────────┐
        │                     │             │                  │
        ▼ N                   ▼ N           ▼ N                ▼ N
     (categories)      (transactions)   ┌──────────────────────────┐
                                        │        sessions          │
                                        │──────────────────────────│
                                        │ id (PK, uuid)            │
                                        │ token (unique)           │
                                        │ user_id (FK → users)     │
                                        │ expires_at               │
                                        │ created_at               │
                                        └──────────────────────────┘
                                                             ┌──────────────────────────┐
                                                             │  password_reset_tokens   │
                                                             │──────────────────────────│
                                                             │ id (PK, uuid)            │
                                                             │ user_id (FK → users)     │
                                                             │ token_hash (unique)       │
                                                             │ expires_at, used_at       │
                                                             │ created_at               │
                                                             └──────────────────────────┘

┌──────────────────────────────┐
│   password_reset_requests    │
│──────────────────────────────│
│ id (PK, uuid)                │
│ email_hash, ip_hash          │
│ created_at                   │
└──────────────────────────────┘
┌──────────────────────────────┐
│       income_sources         │
│──────────────────────────────│
│ id (PK, uuid)                │
│ user_id (FK → users, CASCADE)│
│ name, emoji                   │
│ expected_monthly_cents         │
│ sort_order                     │
│ created_at, updated_at       │
└──────────────────────────────┘
┌──────────────────────────────┐
│          businesses          │
│──────────────────────────────│
│ id (PK, uuid)                │
│ user_id (FK → users, CASCADE)│
│ name, emoji, color           │
│ sort_order                   │
│ created_at, updated_at       │
└──────────────────────────────┘
┌──────────────────────────────┐   ┌──────────────────────────────┐
│          categories          │   │         transactions         │
│──────────────────────────────│   │──────────────────────────────│
│ id (PK, uuid)                │   │ id (PK, uuid)                │
│ user_id (FK → users)         │   │ user_id (FK → users)         │
│ parent_id (self FK, SET NULL) │   │ category_id (FK → categories,│
│ name                         │   │                               │
│ emoji                        │◄──│   nullable, ON DELETE SET NULL)
│                               │   │ business_id (FK → businesses,│
│                               │   │   nullable, ON DELETE SET NULL)
│ color            (hex accent) │ N │ recurring_item_id (FK →      │
│ monthly_budget_cents (int)   │   │   recurring_items, nullable, │
│ budget_group (fixed/flexible)│   │   ON DELETE SET NULL)        │
│ sort_order (int)             │   │   ON DELETE SET NULL)        │
│ created_at, updated_at       │   │ merchant                     │
└──────────────────────────────┘   │ amount_cents (int, signed)   │
                                    │ note (nullable)              │
                                    │ method  (default card)       │
                                    │ status  (default posted)     │
                                    │ account_id (FK → accounts)   │
                                    │ kind, exclude_from_budget    │
                                    │ external_id, source (origin) │
                                    │ source_category, source_account
                                    │ imported_at                  │
                                    │ occurred_at                  │
                                    │ created_at, updated_at       │
                                    └──────────────────────────────┘

┌──────────────────────────────┐   ┌──────────────────────────────┐
│           accounts           │   │        merchant_rules        │
│──────────────────────────────│   │──────────────────────────────│
│ id (PK, uuid)                │   │ id (PK, uuid)                │
│ user_id (FK → users, CASCADE)│   │ user_id (FK → users, CASCADE)│
│ name                         │   │ pattern (normalized merchant)│
│ type, subtype (nullable)     │   │ label (nullable, display)    │
│ mask (nullable)              │   │ category_id (FK → categories,│
│ institution (nullable)       │   │   nullable, ON DELETE SET NULL)
│ current_balance_cents (null) │   │ source     (ai | manual)     │
│ bank_connection_id (nullable)│   │ created_at, updated_at       │
│ plaid_account_id (unique,null)   │ unique (user_id, pattern)    │
│ sort_order (int)             │   │                              │
│ created_at, updated_at       │   │                              │
└──────────────────────────────┘   └──────────────────────────────┘

── External capture (plan 008) ──────────────────────────────────────
┌──────────────────────────────┐   ┌──────────────────────────────┐
│          api_tokens          │   │      channel_identities      │
│──────────────────────────────│   │──────────────────────────────│
│ id (PK, uuid)                │   │ id (PK, uuid)                │
│ user_id (FK → users, CASCADE)│   │ user_id (FK → users, CASCADE)│
│ name                         │   │ channel        ('whatsapp')  │
│ token_hash (unique, sha256)  │   │ external_id (E.164 phone)    │
│ token_prefix                 │   │ verified_at (nullable)       │
│ scope       (default ingest) │   │ last_ingest_id (FK → txns,   │
│ last_used_at, revoked_at     │   │   nullable, ON DELETE SET NULL)
│ created_at                   │   │ last_ingest_at (nullable)    │
└──────────────────────────────┘   │ created_at                   │
                                    │ unique (channel, external_id)│
┌──────────────────────────────┐   └──────────────────────────────┘
│      channel_link_codes      │
│──────────────────────────────│
│ code (PK, text)              │
│ user_id (FK → users, CASCADE)│
│ expires_at                   │
│ created_at                   │
└──────────────────────────────┘
```

## Relationships

- **users → categories:** one-to-many. Deleting a user cascades to their
  categories (`ON DELETE CASCADE`).
- **users → transactions:** one-to-many. Deleting a user cascades to their
  transactions.
- **categories → transactions:** one-to-many, and a transaction's category is
  **nullable** (income has no category). Deleting a category sets its
  transactions' `category_id` to `NULL` (`ON DELETE SET NULL`) rather than
  deleting the transactions.
- **users → sessions:** one-to-many. A session holds an opaque `token` (stored in
  the auth cookie) and an `expires_at`; deleting a user cascades to their
  sessions (`ON DELETE CASCADE`).
- **users → income_sources:** one-to-many (`ON DELETE CASCADE`). Sources label
  positive transactions without participating in expense budget allocation;
  deleting one clears the nullable `transactions.income_source_id` reference.
- **users → businesses:** one-to-many (`ON DELETE CASCADE`). A Business is an
  optional profit-and-loss assignment for income or expenses; deleting it
  preserves transactions and clears nullable `transactions.business_id`
  (`ON DELETE SET NULL`). It stays independent of categories and income sources.
- **users → password_reset_tokens:** one-to-many (`ON DELETE CASCADE`). A reset
  row stores only a SHA-256 `token_hash`, plus expiry and single-use `used_at`
  markers; a newer recovery request invalidates a prior unused token.
- **password_reset_requests:** an unlinked, privacy-minimized rate-limit log.
  It stores SHA-256 hashes of a normalized email and request IP with its creation
  time, never the raw identifier or reset token.
- **password_attempts:** an unlinked, short-lived log of recent wrong passwords
  (`account_hash`, `ip_hash`, `created_at`; SHA-256 hashes only). It has no user key
  so unknown emails count the same way. See
  [`password-attempt-limits.md`](password-attempt-limits.md).
- **users → accounts:** one-to-many (`ON DELETE CASCADE`). An account is a
  bank/card/loan (`name`, `type`, `subtype`, `mask`, `institution`, `current_balance_cents`),
  populated by CSV import, or by bank sync, which also sets
  `bank_connection_id` and `plaid_account_id`.
- **accounts → transactions:** one-to-many; `transactions.account_id` is
  **nullable** (`ON DELETE SET NULL`).
- **users → merchant_rules:** one-to-many (`ON DELETE CASCADE`). A rule a person
  made: normalized merchant `pattern` → `category_id`, with the readable `label`,
  unique per `(user_id, pattern)`. New rows are always `source = 'manual'`;
  `ai` rows from older versions only answer where nothing newer does (plan 039).
  `category_id` FK → categories (`ON DELETE SET NULL`).
- **users → goals:** one-to-many (`ON DELETE CASCADE`). A savings goal
  (`name`, `emoji`, `color`, `target_cents`, `saved_cents`, optional
  `target_date`). `is_roundup_target` marks the one goal that round-up sweeps go
  into (app-enforced single target). The progress label ("Almost there!",
  "Dec 2026") is **derived** on read, not stored.
- **users → recurring_items:** one-to-many (`ON DELETE CASCADE`). Recurring income
  - bills (`amount_cents` signed, `cadence` = `monthly | weekly | yearly`, `paused`,
    optional `category_id` → categories `ON DELETE SET NULL`). The due-date **anchor**
    depends on cadence: monthly → `day_of_month`; weekly → `day_of_week` (0=Sun..6=Sat);
    yearly → `month_of_year` (1..12) + `day_of_month`. `day_of_month` stays NOT NULL
    (defaults to 1 for weekly). "Upcoming bills" are **derived** from the expense rows
    (next due per cadence) — there is no bills table.
- **recurring_items → transactions:** one-to-many through nullable
  `transactions.recurring_item_id`. A manually confirmed occurrence creates a
  normal transaction with this exact link; deleting a recurring definition sets
  the link to `NULL` and preserves the transaction history.
- **users → api_tokens:** one-to-many (`ON DELETE CASCADE`). Bearer tokens for the
  Siri Shortcut / scripts: `token_hash` (sha256, unique), `token_prefix` (display),
  `scope` (`ingest`), `last_used_at`, `revoked_at`. Plan 008.
- **users → channel_identities:** one-to-many (`ON DELETE CASCADE`). Binds an
  external `channel` + `external_id` (a WhatsApp phone; unique per channel) to a
  user. `last_ingest_id` (FK → transactions, `ON DELETE SET NULL`) + `last_ingest_at`
  point at the row a bare `U`/`E` reply undoes/edits. Plan 008.
- **users → channel_link_codes:** one-to-many (`ON DELETE CASCADE`). One-time codes
  shown in-app to bind a phone to a user (`code` PK, `expires_at`). Plan 008.
- **transactions → channel_identities.last_ingest_id:** a captured row can be an
  identity's "last ingest" pointer (`ON DELETE SET NULL`).

## Import columns (on `transactions`)

Added for repeatable import (plan 002):

- `external_id` (nullable) — deterministic per-source-row dedupe key. A **partial
  unique index** on `(user_id, external_id) WHERE external_id IS NOT NULL` makes
  re-imports upsert; manual transactions (null `external_id`) are unconstrained.
- `kind` (default `expense`) — `expense | income | transfer | payment`.
- `exclude_from_budget` (default `false`) — internal moves (transfers, card/loan
  payments) set `true`; budget math ignores them.
- `source_category` / `source_account` — raw import strings, preserved so
  category/account mapping can be re-run without re-importing.
- `income_source_id` (nullable) — a user-owned label for positive transactions;
  importers may map a source column to an existing source by name.
- `imported_at` (nullable) — set on import, null for manual entry.
- `roundup_swept_at` (nullable) — set when this row's spare change has been swept
  into a goal (round-ups), so a later sweep won't recount it. Null = not swept.
- `source` (nullable, plan 008) — origin of the row: null/`manual` = in-app add,
  `import` = CSV, `whatsapp` | `siri` = external capture. Lets a later CSV import
  reconcile against a prior channel capture instead of double-counting.

## Conventions

- **Money:** `amount_cents` is signed — negative = expense, positive = income.
  `monthly_budget_cents` is a non-negative budget.
- **Budget model (envelope):** `users.budget_pool_cents` is the single **total**
  monthly budget and the source of truth for "safe to spend". A category's
  `monthly_budget_cents` is an **allocation within** that total; the budget
  summary exposes `allocatedCents` (sum of category budgets) and
  `unallocatedCents` (`pool − allocated`). `0` pool = never set (drives the "set
  your budget" empty state). See [`plans/007`](../plans/completed/007-signup-and-onboarding-ux.md).
- **Amounts by month:** `budget_changes` (UUID PK, `user_id`, nullable `category_id` and
  `income_source_id`, all `ON DELETE CASCADE`; `month` text, `amount_cents` >= 0) records Personal
  budget changes. Both ids null means the limit; both set is refused. One row per subject and month.
  The columns above hold the latest amount. See
  [Amounts by month](budget-tracking.md#amounts-by-month).
- **Derived, not stored:** a category's "spent this month" and the budget summary
  (incl. safe-to-spend / allocated / unallocated) are computed on read (see
  `src/lib/transactions/repository.ts`), not stored columns.
- **Timestamps:** all `timestamptz`, defaulting to `now()`.

## Shared household schema

Additive tables live in `src/db/group-schema.ts`, re-exported by `schema.ts`.
They are separate from all personal financial tables. The stable membership ID
is the identity referenced by shared financial records, even after an account
leaves or is deleted. See [groups.md](groups.md).

| Table                          | Key fields and relationships                                                                                                                                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groups`                       | UUID PK, name, CAD currency, revision, split method, archived_at, timestamps                                                                                                                                                     |
| `group_members`                | UUID PK, group FK (cascade), nullable user FK (set null), name, role, status, timestamps; unique group/user; partial unique group for active owner                                                                               |
| `group_invites`                | UUID PK, group FK (cascade), unique token hash, creator member FK, optional reactivation member FK, expires/used/revoked timestamps                                                                                              |
| `group_categories`             | UUID PK, group FK (cascade), nullable parent self-FK, name, emoji, accent, archived, timestamps; group/parent index; no self-parent                                                                                              |
| `group_income_sources`         | UUID PK, group FK (cascade), name; unique group plus case-insensitive name                                                                                                                                                       |
| `group_budgets`                | UUID PK, group FK (cascade), month, nonnegative pool cents, timestamps; unique group/month                                                                                                                                       |
| `group_budget_allocations`     | UUID PK, budget FK (cascade), category FK, nonnegative cents; unique budget/category                                                                                                                                             |
| `group_entries`                | UUID PK, group FK (cascade), author/payer member FKs, category FK, nullable income-source FK (set null), kind, signed amount, merchant/note, date, refund_of, settlement flag, split method, version, void timestamp, timestamps |
| `group_entry_shares`           | UUID PK, entry FK (cascade), member FK, nonnegative amount cents/weight; unique entry/member                                                                                                                                     |
| `group_entry_splits`           | Entry UUID PK/FK (cascade), group FK (cascade), percentage/amount/shares method; group index. No row means the category rule applies                                                                                             |
| `group_entry_split_values`     | UUID PK, entry split FK (cascade), member FK, nonnegative value (basis points, cents or parts); unique entry/member                                                                                                              |
| `group_repayments`             | UUID PK, group FK (cascade), sender/recipient/recorder/reverser member FKs, positive cents, date/note, reversal timestamp/reason, created timestamp                                                                              |
| `group_activity`               | UUID PK, group FK (cascade), actor member FK, action/entity UUID, JSON detail, timestamp                                                                                                                                         |
| `group_mutations`              | UUID PK, group/actor FKs, UUID key, payload hash, JSON receipt; unique group/actor/key                                                                                                                                           |
| `group_invite_attempts`        | UUID PK, user FK (cascade), timestamp; indexed by user/date                                                                                                                                                                      |
| `group_category_splits`        | Category UUID PK/FK (cascade), group FK (cascade), equal/percentage method; group index                                                                                                                                          |
| `group_category_split_weights` | UUID PK, category rule FK (cascade), member FK, basis-point weight 0–10000; unique category/member                                                                                                                               |
| `group_split_defaults`         | UUID PK, group/member FKs, basis-point weight (0–10000); unique group/member                                                                                                                                                     |

Expense/refund entry shares and repayment amounts are positive magnitudes; entry
amounts are signed. Income has no shares or settlement impact. `refund_of` is an
application-validated same-group link rather than a DB FK. Other same-group
relationships and share conservation are validated under a group row lock in
repositories. No shared financial FK cascades from `users`. Only explicit group
removal would cascade household tables; there is no hard-delete API.

```
users ──< group_members >── groups ──< group_categories
             │                ├────< group_budgets ──< group_budget_allocations
             │                ├────< group_entries ──< group_entry_shares
             │                ├────< group_repayments
             └── referenced ──┼────< group_activity
                 by stable ID ├────< group_mutations
                              ├────< group_invites
                              └────< group_split_defaults
users ──< group_invite_attempts
group_categories ──< group_categories (two levels, same-group parent validated)
groups ──< group_income_sources ──< group_entries (income only)
group_entries ── group_entry_splits ──< group_entry_split_values >── group_members
group_categories ── group_category_splits ──< group_category_split_weights >── group_members
```

### Independent split calculations

`group_split_results` has an entry UUID primary key/FK (cascade), group FK
(cascade), JSON financial snapshot/member shares, review state, reviewed version
and calculation timestamp. It is one-to-one with group_entries and many-to-one
with groups. Snapshot JSON stores signed original cents, category, payer, date,
kind, settlement eligibility, positive share cents and, for a one-off split,
its `customMethod`. Review is current, pending
or excluded. Existing normalized group_category_splits / weights provide the
hierarchical rules; no duplicate category-rule storage is introduced.
See [Split & Settle](split-and-settle.md).

### Category organization and household planning

`categories.parent_id` is a nullable self-reference (`SET NULL` on delete).
Application validation enforces same-user ownership and at most two levels.
`group_categories.sort_order` is a persisted integer sibling/display order.
`group_goals` has a group cascade FK, name/icon/colour, target/saved integer cents,
optional target date, round-up target flag, order and timestamps.
`group_recurring_items` has a group cascade FK, name/icon, signed integer cents,
cadence and day/month anchors, pause flag, nullable group category FK (`SET NULL`),
order and timestamps. `group_entries.recurring_item_id` references this schedule
with `SET NULL`; `roundup_swept_at` records collection without changing money.

```
groups ──< group_goals
groups ──< group_recurring_items ──< group_entries
group_categories ──< group_recurring_items
categories ──< categories (two-level personal tree)
```

See [category management](category-management.md) and
[shared ledger features](shared-ledger-features.md).

## Push notifications

| Table                      | Ownership / foreign keys                                                                     | Main fields and uniqueness                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `notification_preferences` | `user_id` PK → users (cascade delete)                                                        | `group_activity`, `weekly_reminder`, `bank_activity`, `time_zone`, `locale`; opt-ins default false                        |
| `push_subscriptions`       | UUID PK; `user_id` → users, `session_id` → sessions (both cascade)                           | unique HTTPS `endpoint`, `p256dh`, `auth`, `created_at`; user index                                                       |
| `notification_jobs`        | UUID PK; `subscription_id` → push_subscriptions, nullable `group_id` → groups (both cascade) | `kind`, `dedupe_key`, `attempts`, `available_at`, `created_at`, `completed_at`; unique subscription/event; due-time index |

A user has one preferences row and many session-bound subscriptions. A
subscription has many queued jobs. Group jobs are inserted atomically with group
activity, and bank jobs with the sync that caused them; weekly jobs are deduplicated per
device and local Sunday. No monetary
amounts or transaction contents are stored in the notification outbox. See
[push-notifications.md](push-notifications.md).

## Group merchant rules

```mermaid
erDiagram
  groups ||--o{ group_merchant_rules : owns
  group_categories ||--o{ group_merchant_rules : categorizes
  group_merchant_rules {
    uuid id PK
    uuid group_id FK
    uuid category_id FK
    text pattern "unique with group_id"
    text label
    timestamptz updated_at
  }
```

The table lives in `src/db/group-rule-schema.ts`, re-exported by `schema.ts`.
Both foreign keys cascade on physical deletion; application writes validate that
the category belongs to the same group and is active. Rules are group-owned,
shared by all active members, and independent of Personal merchant rules.
Archived categories are ignored; merges remap rules to the surviving category.

## Group share to Personal (plan 036)

```mermaid
erDiagram
  transactions ||--o| transaction_group_links : "is a copy"
  users ||--o{ transaction_group_links : owns
  group_entries |o--o{ transaction_group_links : "source record"
  users ||--o{ group_category_personal_maps : remembers
  group_categories ||--o{ group_category_personal_maps : maps
  categories ||--o{ group_category_personal_maps : "to"
  group_members ||--o| group_member_personal_prefs : configures
  users ||--o{ group_personal_notices : receives
  transaction_group_links {
    uuid transaction_id PK "FK transactions, cascade"
    uuid user_id FK "cascade"
    uuid group_id FK "set null"
    uuid group_entry_id FK "set null; unique with user_id"
    text origin "mine | others"
    jsonb share_basis "totalCents, shareCents, refundShareCents, weight, source"
    timestamptz detached_at "retired hand-edit marker; cleared by re-sync"
  }
  group_category_personal_maps {
    uuid user_id PK
    uuid group_category_id PK
    uuid personal_category_id FK
  }
  group_member_personal_prefs {
    uuid member_id PK
    uuid user_id FK
    boolean show_option "default true"
    boolean last_checked "default true"
    boolean add_from_others "default true"
    uuid default_category_id FK "set null"
  }
  group_personal_notices {
    uuid id PK
    uuid user_id FK
    uuid group_id FK "set null"
    text kind "othersAdded | voided"
    text merchant
    text group_name
    timestamptz seen_at
  }
```

The tables live in `src/db/group-personal-schema.ts`, re-exported by
`schema.ts`. All four are **personal data**: they cascade with the account.
Group-side deletes only `set null` a link, so a personal copy never disappears
because the group changed; no group table references them. The copy itself is
an ordinary `transactions` row with `source = 'group'`. See
[group-share-to-personal.md](group-share-to-personal.md).

## Bank sync (plan 040)

```mermaid
erDiagram
  users ||--o{ bank_connections : connects
  users ||--o{ bank_transactions : owns
  bank_connections |o--o{ accounts : syncs
  bank_connections ||--o{ bank_pending : "has not posted"
  accounts |o--o{ bank_pending : "has not posted"
  accounts ||--o{ bank_transactions : reports
  transactions |o--o| bank_transactions : "stands for"
  bank_connections {
    uuid id PK
    uuid user_id FK "cascade"
    text plaid_item_id "unique"
    text institution_name
    text access_token_encrypted
    integer key_version
    text cursor "null = never synced"
    text status "choosing | active | expiring | needs_reconnect"
    date start_date
    timestamptz last_synced_at
    text last_error_code
    timestamptz balances_accepted_at "null = store no balances"
    timestamptz logos_read_at "null = read logos with the next sync"
    timestamptz sync_locked_until
    timestamptz created_at
    timestamptz updated_at
  }
  merchant_logos {
    uuid id PK "in the image address"
    text merchant_key "unique; no user reference"
    text image "PNG, base64"
    timestamptz created_at
  }
  bank_pending {
    uuid id PK
    uuid connection_id FK "cascade"
    uuid account_id FK "cascade; null = saved before this column"
    text plaid_transaction_id "unique"
    text merchant
    integer amount_cents "signed, negative = expense"
    date occurred_on
  }
  bank_transactions {
    uuid id PK
    uuid user_id FK "cascade"
    uuid account_id FK "cascade"
    text plaid_transaction_id "unique"
    text merchant
    integer amount_cents "signed, negative = expense"
    date occurred_on
    uuid transaction_id FK "set null; unique"
    boolean created_ledger_row "false = matched an existing entry"
    text state "linked | review | dismissed | kept"
    timestamptz created_at
    timestamptz updated_at
  }
  bank_token_revocations {
    uuid id PK
    text access_token_encrypted
    integer key_version
    integer attempts
    timestamptz available_at
    timestamptz created_at
  }
```

The tables live in `src/db/bank-schema.ts`, re-exported by `schema.ts`, and are
personal data. `bank_token_revocations` deliberately references no one. See
[bank-sync.md](bank-sync.md).

## Feature flags

```mermaid
erDiagram
  feature_flags ||--o{ feature_flag_users : invites
  users ||--o{ feature_flag_users : "is invited"
  feature_flags {
    text key PK
    text mode "off | invited | everyone (checked)"
    text description
  }
  feature_flag_users {
    text flag_key PK "FK feature_flags, cascade"
    uuid user_id PK "FK users, cascade"
    timestamptz created_at
  }
```

The tables live in `src/db/feature-flag-schema.ts` and are edited by hand in Neon.
See [feature-flags.md](feature-flags.md).

## Notification bell

```mermaid
erDiagram
  users ||--o| inbox_progress : "has read and cleared"
  inbox_progress {
    uuid user_id PK "FK users, cascade"
    timestamptz read_through
    timestamptz cleared_through
  }
  announcements {
    uuid id PK
    text title
    text body
    text title_fr "and body_fr, *_zh_hans, *_zh_hant; empty = English"
    text href "a page of Sprout (checked)"
    timestamptz published_at
    timestamptz ends_at
  }
```

The tables live in `src/db/inbox-schema.ts`. Group and bank news is read from
`group_activity` and `bank_transactions`, not copied. See
[notification-bell.md](notification-bell.md).
