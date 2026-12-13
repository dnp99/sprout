# 036 — Add my group share to Personal

**Status:** Proposed. Plan only — not approved for implementation. Needs a
decision on the standing rule below before any build.

## Problem

When someone records a $100 household grocery run in a group, their **personal**
budget doesn't know they spent anything. To see their real spending they have
to type their share ($40) into Personal by hand. Members want an option so
that adding a group transaction also adds **their own share** to their
personal ledger.

## ⚠️ This reverses a standing rule

`AGENT.md` / `CLAUDE.md` (Group finances) say:

> Never copy group activity into personal transactions …

and [plan 022](022-groups.md) lists "personal transaction linking/copying" as
deferred. [docs/groups.md](../docs/groups.md) says no personal transaction
linking exists.

This feature needs that rule replaced with a narrower one, proposed as:

> Group activity is never copied into Personal automatically. A member may
> **opt in** to add **their own share** of a group expense to **their own**
> Personal ledger. The personal row is private to them, linked to the group
> record, and never changes group data. Group history is never read from, or
> deleted with, personal data.

**Decision needed (D0):** approve that rule change. If not approved, this plan
stops here.

## Goal

- In the group **Add** and **Edit** transaction modals, a toggle:
  **"Also add my share to Personal"** with a preview line:
  "Adds −$40.00 (your 40% of $100.00) to Personal · Groceries".
- Saving the group record also creates **one personal expense** for the
  signed-in member's share, in a personal category they pick (remembered per
  group category).
- The personal row stays **linked**: if the group record's amount, date,
  category, payer or split changes, or the record is voided, the personal row
  follows (see "Keeping it in sync").
- Only the **signed-in member's own** ledger is ever written. Nobody can add
  rows to another member's Personal.

### Out of scope (v1)

- Adding shares for records **other members** add (each member opting in to
  "auto-add my share when others record expenses"). Possible v2 — see Q2.
- Back-filling shares for existing group records (could be a later bulk
  action).
- Refunds and income. A refund of a linked expense doesn't adjust Personal in
  v1 — see Q5.
- Reconciling against a bank import of the same card charge (see "Bank
  import double counting").
- Changing anything in group accounting, balances, Split & settle or exports.

## Key concepts

### Which share?

Personal should reflect what the member **consumed**, not what they **paid**.
If I pay $100 and my split is 40%, my personal spending is **$40**. What I
fronted for others is a debt Alex owes me; that is already tracked by Split &
settle and shouldn't inflate my personal budget.

Share source, in order:

1. The record's saved split result (after Split & settle applied it).
2. Otherwise the estimate: custom split ([plan 035](035-custom-transaction-split.md))
   or the category rule — the same `estimateExpenseSplit()` /
   `transactionSplitBreakdown()` already used for the modal preview.

Money stays integer cents; the share comes straight from `allocate()`. No new
rounding.

### Shared-funds expenses

Today's estimate returns nothing when the payer is **Shared funds** (no debt).
But the member still consumed a share of that spending. Q3 asks whether
shared-funds records should offer the toggle (recommended: yes — compute the
share with the same rule weights, ignoring the payer).

## Design

### 1. Data model (personal side only)

No group tables change. Two personal-side tables (generated migration via
`npm run db:generate` + `db:migrate`; update `docs/er-diagram.md`):

```
transaction_group_links            -- one per personal copy
  transaction_id   uuid pk → transactions.id   (on delete cascade)
  user_id          uuid    → users.id          (on delete cascade)
  group_id         uuid    → groups.id         (on delete set null)
  group_entry_id   uuid    → group_entries.id  (on delete set null)
  share_basis      jsonb   -- { totalCents, shareCents, weight, source: "saved"|"estimate" }
  detached_at      timestamptz null  -- set when the user edits the copy's money/date by hand
  UNIQUE (user_id, group_entry_id)

group_category_personal_maps       -- remembers category choice
  user_id               uuid → users.id            (cascade)
  group_category_id     uuid → group_categories.id (cascade)
  personal_category_id  uuid → categories.id       (cascade)
  PK (user_id, group_category_id)
```

- The personal row itself is an ordinary `transactions` row with
  `source = 'group'`, negative `amountCents` = −share, the group merchant, the
  group date, and a note like "Household · your 40% of $100.00".
- `set null` on group/entry deletion means **personal rows never disappear
  because of group-side changes**; they just become unlinked.
- Account deletion cascades the personal rows and links (they're personal
  data) and never touches group history — consistent with the existing rule.

### 2. Domain logic

New domain folder `src/lib/group-personal/` (repository, dto, validation +
tests), keeping group and personal code separate:

- `memberShareCents(entry, data, memberId)` — pure; saved result first, else
  estimate; returns `{ shareCents, weight, source }` or `null`.
- `personalCopyDraft(entry, share, mapping, groupName)` — pure; builds the
  personal transaction fields.
- `syncLinkedCopy(link, entry, share)` — pure; returns the update to apply (or
  "leave alone" when detached).

### 3. Writing it (API)

- Group entry create/update payloads accept optional
  `personalShare: { enabled: boolean; personalCategoryId: string }`.
- The server writes the group record exactly as today, then — in the **same
  database transaction** — creates/updates the signed-in user's personal row
  and link. If the personal write fails, the whole save fails and the modal
  keeps its draft (no half-saved state).
- Locks: user first, then group — the existing order in `docs/groups.md`.
- Server re-computes the share itself; the client preview is never trusted.
- Turning the toggle off on Edit removes the personal copy (with a confirm,
  since it deletes a personal row).

### 4. Keeping it in sync

Triggered after any group write that affects a linked record (edit, bulk
edit, category merge, Split & settle apply, void):

| Group change | Linked personal row |
|---|---|
| Amount / split / Split applied | amount updated to the new share |
| Date, merchant | updated |
| Category | stays on its personal category (personal categories are the user's own choice) |
| Voided | personal row deleted? or kept and marked — **Q4** |
| Member leaves group | link kept; no further updates |
| User edited the personal copy's amount/date | `detached_at` set; sync stops; row shows "Edited — no longer synced" with a **Re-sync** action |

Because other members can edit group records, a sync may change **my**
personal row as a result of **their** action. That's intended (it's my share
of a shared bill), but the row shows a "Updated from Household" edit
highlight using the existing 3-day edited-highlight preference.

Sync runs server-side inside the group write's transaction for each linked
user (bounded: one row per member per entry), so balances and Personal never
disagree.

### 5. UI

**Group Add/Edit modal** (desktop dialog + mobile sheet), under the split
preview:

```
[✓] Also add my share to Personal
    −$40.00 · your 40% of $100.00 · estimate
    Personal category  [ 🛒 Groceries ▾ ]
```

- Hidden for income and refunds; disabled with a reason if no share can be
  computed (e.g. invalid split rules).
- Category uses the shared `Select`, pre-filled from
  `group_category_personal_maps`, then a same-name match, then empty
  (required).
- **Default state of the toggle** per group, remembered per user — Q1.

**Personal ledger:** linked rows show a small group tag ("Household") and
open a read-only "From group" panel with the full amount, your share, and a
link to the group record. Editing the amount there detaches it (with a
warning).

**Group ledger:** a tiny "In your Personal" indicator on records you've linked,
visible **only to you** — other members never see anything about your
personal ledger.

All strings via `next-intl` (en + fr). Tokens only; light/dark; ≥ 44px
targets.

## Privacy & safety checklist

- Group APIs never return personal data; the "In your Personal" flag is
  computed per requesting user only.
- Personal APIs never return other members' shares or names beyond the group
  name and merchant already visible to the user.
- No group financial data is created, changed or deleted by this feature.
- Exports: personal CSV includes the rows (they're yours); group CSV unchanged.

## Bank import double counting

If the member also imports their card statement, the full $100 charge will
appear in Personal next to the $40 share. v1 leaves this to the user
(exclude or delete the imported row). A later plan can reconcile: match an
imported charge to a linked group record and offer "Replace with my share".
Noted so it isn't a surprise.

## Build slices

1. **Rule + docs** — update `AGENT.md`/`CLAUDE.md` rule wording (both files
   must stay identical — `check:agent-docs`), `docs/groups.md`.
2. **Schema + pure helpers** — two tables, `memberShareCents`,
   `personalCopyDraft`, `syncLinkedCopy`, with unit tests (shares at odd cents,
   custom split, saved vs estimate, detached, shared funds per Q3).
3. **API + sync** — create/update/remove in the group write transaction; sync
   on edit, bulk edit, merge, Split apply, void. Integration tests:
   permissions (never another member's ledger), rollback on failure, lock
   order, group deletion leaves personal rows, account deletion leaves group
   history.
4. **UI** — modal toggle + category picker, personal row tag and "From group"
   panel, group-side private indicator, detach/re-sync.
5. **Docs + verification** — new `docs/group-share-to-personal.md`, ER diagram,
   browser checks desktop + phone, light/dark.

## Decisions needed

- **D0.** Approve replacing the "never copy group activity into Personal" rule
  with the opt-in rule above. *(Blocking.)*

## Open questions (with recommendations)

1. **Toggle default:** off, on, or remember my last choice per group?
   → *Remember last choice per group, off the first time.*
2. **Records added by others:** v1 only covers records **I** add. Add a
   per-group setting "Also add my share when others record expenses" later?
   → *Yes, as v2.*
3. **Shared-funds expenses:** offer the toggle?
   → *Yes, using the same split weights.*
4. **Group record voided:** delete the personal copy, or keep it marked
   "Group record voided" for the user to delete?
   → *Delete it automatically, since it mirrors a record that no longer
   counts; show a one-time notice.*
5. **Refunds:** should a refund of a linked expense reduce my personal copy?
   → *Not in v1; v2 can add a linked personal refund for my share.*
6. **Edit by hand:** allow editing the personal copy's amount at all, or keep
   it read-only while linked? → *Allow, which detaches it, with Re-sync to
   undo.*
