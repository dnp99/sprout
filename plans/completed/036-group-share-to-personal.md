# 036 — Add my group share to Personal

**Status:** Built 2026-12-15 on `develop` (see [docs/group-share-to-personal.md](../../docs/group-share-to-personal.md)).
Deviation: no server-formatted note is stored on copies; the UI renders the
share detail from the link's basis so it is translated. Custom splits (plan 035)
are not built yet, so shares use the saved result or category rules.

## Problem

When someone records a $100 household grocery run in a group, their **personal**
budget doesn't know they spent anything. To see their real spending they have
to type their share ($40) into Personal by hand. Members want their own share
of group expenses to land in their personal ledger automatically, with control
over when it happens.

## ⚠️ This reverses a standing rule

`AGENT.md` / `CLAUDE.md` (Group finances) say:

> Never copy group activity into personal transactions …

and [plan 022](../022-groups.md) lists "personal transaction linking/copying" as
deferred. [docs/groups.md](../../docs/groups.md) says no personal transaction
linking exists.

This feature needs that rule replaced with a narrower one, proposed as:

> A member may add **their own share** of group expenses to **their own**
> Personal ledger, controlled by their own group settings. The personal row is
> private to them, linked to the group record, and never changes group data.
> Group history is never read from, or deleted with, personal data.

**D0: approved 2026-12-13.** The rule text in `AGENT.md`/`CLAUDE.md` is updated
in build slice 1, together with the code, so the rules never describe a feature
that doesn't exist yet.

## Goal

- Each member controls this **per group** in Group Settings (defaults below).
- In the group **Add** and **Edit** transaction modals, a clearly highlighted
  option **"Add my share to Personal"** — shown and checked by default.
- Saving creates/updates **one personal expense** for the signed-in member's
  share, in a personal category they pick (remembered per group category), and
  shows a **toast** confirming it.
- Optionally (a separate setting), **records other members add** also put the
  member's share into their Personal.
- The personal row stays **linked**: amount, date, split, refunds and voids on
  the group record flow through to it.
- A member's Personal ledger is only ever written **for that member, per that
  member's own settings**. Nobody can choose to write into someone else's
  Personal.

### Out of scope (v1)

- Back-filling shares for group records that existed before the member turned
  this on (could be a later bulk action).
- Income (no member shares exist for group income).
- Reconciling against a bank import of the same card charge (see "Bank
  import double counting").
- Changing anything in group accounting, balances, Split & settle or exports.

## Group Settings → "My Personal ledger"

A per-member, per-group section (only you see your own):

| Setting | Default | What it does |
|---|---|---|
| **Show "Add my share to Personal" when I add or edit** | **On** | Shows the option in the group Add/Edit modals. Off hides it entirely. |
| **Checked by default** | **On** | Starting state of that option; after that it remembers your last choice in this group. |
| **Also add my share when others record expenses** | **On** | Server adds your share for expenses other members record. |
| **Default Personal category** | — | Fallback when a group category has no remembered mapping. |

Because "others' records" is on by default, every member sees a one-time
notice the first time a share is added to their Personal from someone else's
record ("Your share of *Costco* was added to Personal · Change in Group
Settings"). Nothing is back-filled when the feature ships; only records saved
afterwards are added.

Turning a setting off never deletes existing linked rows; it only stops new
ones. A separate **"Remove linked shares from Personal"** action (with confirm)
exists if the member wants them gone.

## Key concepts

### Which share?

Personal reflects what the member **consumed**, not what they **paid**. If I
pay $100 and my split is 40%, my personal spending is **$40**. What I fronted
for others is a debt tracked by Split & settle and shouldn't inflate my
personal budget.

Share source, in order:

1. The record's saved split result (after Split & settle applied it).
2. Otherwise the estimate: custom split ([plan 035](../035-custom-transaction-split.md))
   or the category rule — the same `estimateExpenseSplit()` /
   `transactionSplitBreakdown()` used for the modal preview.

Money stays integer cents; the share comes from `allocate()`. No new rounding.

### Shared-funds expenses — included

Today's estimate returns nothing when the payer is **Shared funds** (no debt).
For this feature, the share is computed with the **same split weights**,
ignoring the payer, so household spending paid from shared funds still shows
up in each member's Personal. Group balances are unaffected.

### Refunds — included

A refund linked to a group expense **reduces the linked Personal copy** by my
share of the refund (using the existing `refundShares()` caps), so Personal
shows the net: $40 share − $10 refund share = **$30**. One row, no extra
clutter. (Trade-off: a refund in a later month lowers the original month's
Personal spending. Acceptable for v1; noted in docs.)

## Design

### 1. Data model (personal side + one prefs table)

No existing group tables change. Generated migration via `npm run db:generate`
+ `db:migrate`; update `docs/er-diagram.md`.

```
transaction_group_links            -- one per personal copy
  transaction_id   uuid pk → transactions.id   (on delete cascade)
  user_id          uuid    → users.id          (on delete cascade)
  group_id         uuid    → groups.id         (on delete set null)
  group_entry_id   uuid    → group_entries.id  (on delete set null)
  origin           text    -- 'mine' | 'others' (who recorded the group expense)
  share_basis      jsonb   -- { totalCents, shareCents, refundShareCents, weight, source: "saved"|"estimate" }
  detached_at      timestamptz null  -- set when the user edits the copy's amount/date by hand
  UNIQUE (user_id, group_entry_id)

group_category_personal_maps       -- remembers category choice
  user_id               uuid → users.id            (cascade)
  group_category_id     uuid → group_categories.id (cascade)
  personal_category_id  uuid → categories.id       (cascade)
  PK (user_id, group_category_id)

group_member_personal_prefs        -- the Group Settings section above
  member_id                uuid pk → group_members.id (cascade)
  user_id                  uuid    → users.id         (cascade)
  show_option              boolean default true
  last_checked             boolean default true      -- "checked by default", then last choice
  add_from_others          boolean default true
  default_category_id      uuid null → categories.id (set null)
```

- The personal row is an ordinary `transactions` row with `source = 'group'`,
  negative `amountCents` = −(share − refund share), the group merchant and date,
  and a note like "Household · your 40% of $100.00".
- `set null` on group/entry deletion: **personal rows never disappear because
  of group-side deletes**; they become unlinked. (Voids are different — see
  sync table.)
- Account deletion cascades personal rows, links and prefs (personal data) and
  never touches group history.

### 2. Domain logic

New domain folder `src/lib/group-personal/` (repository, dto, validation +
tests), keeping group and personal code separate:

- `memberShareCents(entry, family, data, memberId)` — pure; saved result first,
  else estimate (shared-funds aware); subtracts the member's refund shares.
- `personalCopyDraft(entry, share, category, groupName)` — pure.
- `resolvePersonalCategory(groupCategoryId, maps, prefs, personalCategories)` —
  remembered map → same-name match → default category → Uncategorized.
- `syncLinkedCopy(link, entry, share)` — pure; the update to apply, or "leave
  alone" when detached, or "delete" when voided.
- `membersToAutoAdd(entry, prefsByMember, authorId)` — pure; which other
  members' ledgers to write (`add_from_others = true`, active, eligible
  expense).

### 3. Writing it (API)

- Group entry create/update payloads accept optional
  `personalShare: { enabled: boolean; personalCategoryId?: string }` for the
  **signed-in** member only.
- The server writes the group record as today, then **in the same database
  transaction**:
  1. the author's personal copy (if enabled), and
  2. copies for other members with `add_from_others = true`.
  If any personal write fails, the whole save fails and the modal keeps its
  draft — no half-saved state.
- Locks: user first, then group (existing order); other members' personal
  writes are row-level inserts keyed by `(user_id, group_entry_id)`, so they
  don't need those users' locks. Bounded: at most one row per member.
- Server recomputes every share; the client preview is never trusted.
- Unchecking the option on Edit removes the author's own copy (confirm, since
  it deletes a personal row).
- Response includes `personalShare: { added|updated|removed, amountCents,
  categoryName }` for the toast.

### 4. Keeping it in sync

Triggered by any group write affecting a linked record (edit, bulk edit,
category merge, Split & settle apply, refund add/edit/void, void):

| Group change | Linked personal row |
|---|---|
| Amount / split / Split applied | amount → new share |
| Refund added / edited / voided | amount → share − refund share |
| Date, merchant | updated |
| Category | personal category unchanged (it's the member's own choice) |
| Record voided | personal row **deleted**; one-time notice in Personal: "Removed your share of *Costco* — the group record was voided" |
| Member leaves group | link kept; no further updates |
| Member edited the copy's amount/date by hand | `detached_at` set; sync stops; row shows "Edited — no longer synced" with **Re-sync** |

Other members can edit group records, so a sync may change **my** row because
of **their** action. That's intended; the row gets an "Updated from
Household" highlight via the existing 3-day edited-highlight preference.

### 5. UI

**Group Add/Edit modal** (desktop dialog + mobile sheet), directly under the
split preview — styled as a **highlighted card** (`bg-primary-soft`,
`border-primary` hairline, check icon), not a plain checkbox:

```
┌──────────────────────────────────────────────────┐
│ [✓] Add my share to Personal                     │
│     −$40.00 · your 40% of $100.00 · estimate     │
│     Personal category  [ 🛒 Groceries ▾ ]        │
└──────────────────────────────────────────────────┘
```

- Shown when `show_option` is on; checked per `last_checked` (default on).
- Hidden for income; for refunds it shows the effect instead ("Lowers your
  Personal copy by $4.00").
- Disabled with a reason if no share can be computed (e.g. invalid split
  rules).
- Category picker uses the shared `Select`, pre-filled via
  `resolvePersonalCategory`.

**Toast after save** (existing toast system):

- "Added −$40.00 to Personal · Groceries" with **View** and **Undo** (Undo
  removes the personal copy only, never the group record).
- On edit: "Updated your Personal share to −$30.00".
- On uncheck: "Removed your share from Personal".

**Group Settings:** the "My Personal ledger" section above, with a one-line
explainer and a link to the docs.

**Personal ledger:** linked rows show a small group tag ("Household"); the
edit modal shows a read-only "From group" panel (full amount, your share,
refunds, link to the group record). Editing amount/date detaches it (with a
warning). Rows added from others' records are tagged the same way. A banner
appears when auto-added rows landed in Uncategorized ("2 group shares need a
category").

**Group ledger:** a tiny "In your Personal" indicator on records linked to
your ledger, visible **only to you**.

All strings via `next-intl` (en + fr). Tokens only; light/dark; ≥ 44px
targets.

## Privacy & safety checklist

- Group APIs never return personal data; "In your Personal" and prefs are
  per requesting member only.
- Personal APIs never expose other members' shares or settings.
- A member's Personal is written only per **that member's** settings; the
  author's choices never write into another member's ledger.
- No group financial data is created, changed or deleted by this feature.
- Exports: personal CSV includes the rows; group CSV unchanged.

## Bank import double counting

If the member also imports their card statement, the full $100 charge appears
in Personal next to the $40 share. v1 leaves this to the user (exclude or
delete the imported row). A later plan can match an imported charge to a
linked group record and offer "Replace with my share".

## Build slices

1. **Rule + docs** — update `AGENT.md`/`CLAUDE.md` rule wording (kept
   identical — `check:agent-docs`), `docs/groups.md`.
2. **Schema + pure helpers** — three tables; `memberShareCents`,
   `resolvePersonalCategory`, `personalCopyDraft`, `syncLinkedCopy`,
   `membersToAutoAdd`, with unit tests (odd cents, custom split, saved vs
   estimate, shared funds, refunds and caps, detached, void → delete).
3. **API + sync** — author copy, others' auto-add, sync on every affecting
   write, toast payload. Integration tests: never writes without the target
   member's setting, rollback on failure, lock order, group deletion leaves
   personal rows, account deletion leaves group history.
4. **Group Settings section** — prefs read/write, remove-linked action.
5. **Modal + toast + Personal UI** — highlighted option card, category
   picker, toasts with Undo, row tags, "From group" panel, detach/re-sync,
   uncategorized banner, void notice, group-side private indicator.
6. **Docs + verification** — `docs/group-share-to-personal.md`, ER diagram,
   browser checks desktop + phone, light/dark.

## Decisions (2026-12-13)

1. **Option default:** shown and **checked by default**, clearly highlighted,
   then remembers the last choice per group. Toast after save.
2. **Records others add:** yes — controlled by the member's own Group
   Settings toggle.
3. **Shared-funds expenses:** yes, same split percentages.
4. **Voided group record:** delete the Personal copy automatically, one-time
   notice.
5. **Refunds:** yes — reduce the linked Personal copy.
6. **Editing the copy:** allowed; detaches from sync; Re-sync relinks.
7. **Group Settings:** members opt in to see the option — **opted in by
   default**.
8. **D0 rule change:** approved.
9. **Others' records:** "Also add my share when others record expenses" is
   **on by default**. Members can turn it off per group in Group Settings.

