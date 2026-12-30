# Group share to Personal

A member can have **their own share** of group expenses land in **their own**
Personal ledger automatically (plan
[036](../plans/completed/036-group-share-to-personal.md)). It is the only way
group activity reaches Personal, and it never changes group data, balances,
Split & settle or exports.

## Which amount

Personal reflects what a member **consumed**, not what they paid. Alex pays
$100 at Costco for Maple House with a 40/60 split: Taylor's Personal gets
**−$40**, Alex's gets **−$60**. What Alex fronted for Taylor is a debt Split &
settle tracks; it doesn't inflate Alex's budget.

`memberShareBasis()` in `src/lib/group-personal/share.ts` decides the share:

1. The saved Split & settle result for the record, when it has member shares.
2. Otherwise the category-rule estimate (`ruleShares()`), **ignoring the
   payer** — so expenses paid from shared funds still reach each member.
3. Linked refunds reduce it using Split & settle's capacity caps
   (`refundShares()`), in the same order. One Personal row shows the net:
   $40 − $10 refund share = −$30. A refund in a later month lowers the
   original month's Personal spending (accepted v1 trade-off).

Money stays integer cents via `allocate()`; no new rounding. When split rules
are invalid for the current membership no share can be computed: the modal
disables the option with a reason, and existing copies keep their last amount.

## Settings (per member, per group)

Group Settings → **My Personal ledger** (`GroupPersonalSettings`), only visible
to the member themself. An absent `group_member_personal_prefs` row means all
defaults.

| Setting                                  | Default | Effect                                                    |
| ---------------------------------------- | ------- | --------------------------------------------------------- |
| Offer to add my share to Personal        | On      | Shows the option in the group Add/Edit modal.             |
| Start with the box ticked                | On      | Starting state; then remembers the member's last choice.  |
| Add my share when others record expenses | On      | Copies are added for records other members create.        |
| Category to use when there’s no match    | none    | Fallback when no remembered or same-name category exists. |

Each setting has a line under it saying what it does. Start with the box ticked is
indented under the first setting and hidden while that is off.

Turning a setting off never deletes copies. **Remove linked shares from
Personal** (confirmed) deletes only the member's own copies for that group.
Nothing is back-filled for records saved before the feature shipped.

## Writing copies

- The group modal sends `personalShare: { enabled, personalCategoryId? }` on
  the `entry` operation — only for the signed-in author. The server recomputes
  the share; the client preview (`previewExpenseShare`) is never trusted.
- `syncGroupPersonal()` (`src/lib/group-personal/sync.ts`) runs at the end of
  every group write path — `mutateGroup` (for operations that can change
  records or split rules), `bulkGroup` (including copies into another group)
  and `importGroup` — **inside the same transaction**. If any personal write
  fails, the group save fails and the modal keeps its draft.
- New records written by someone else get copies for each active member whose
  own `add_from_others` is on (`membersToAutoAdd`). The author's choices never
  write into another member's ledger.
- Personal category: remembered map (`group_category_personal_maps`, updated
  whenever the author picks one) → same-name personal category → default →
  Uncategorized (`resolvePersonalCategory`). Only the member's own categories
  are candidates.
- Merchant: the group record's description, or the group's name when the
  record has none (Personal rows require a merchant to stay editable).
- No note text is stored on the copy; the UI renders "your 40% of $100" from
  the link's `share_basis`, in the reader's language.

## Keeping copies in sync

| Group change                                            | Linked Personal row                                        |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| Amount, custom split, split rules, Split & settle apply | Amount → new share                                         |
| Refund added / edited / voided                          | Amount → share − refund share                              |
| Date, merchant                                          | Updated                                                    |
| Category                                                | Unchanged (the Personal category is the member's choice)   |
| Record deleted                                          | Row deleted; one-time notice, except to whoever deleted it |
| Member leaves the group                                 | Link kept; no further updates                              |
| Group deleted                                           | Row kept; link's group/entry set to null                   |

Another member's edit can change my copy; that's intended.

## What the member can change in Personal

The copy's **amount, date and type are read-only** in Personal: they always
mirror the group record. To change them, edit the record in the group; the
copy follows on save. The member can still change the **category, merchant,
note, business** and **Exclude from budget**, and can **delete** the copy (with
the usual confirmation). Deleting removes only the Personal row; it stays
deleted, because later group edits never re-add it — only ticking "Add my share
to Personal" on that record again does.

- `updateTransaction` rejects a change to a linked copy's amount, calendar day
  or type with `LockedGroupShareError` (`src/lib/group-personal/locked.ts`); the
  PATCH route answers 400 with `details.locked`. The day is compared by calendar
  date, since the edit form sends a bare date.
- A merchant edited in Personal is overwritten if the group record's
  description changes later.
- **Retired "hand-edited" state.** Copies used to stop following the group once
  their amount or date was edited (`transaction_group_links.detached_at`, with a
  Re-sync button). That state no longer arises. Run
  `npm run db:resync-group-shares` once per database after deploying: it
  re-syncs every such copy to its group record (amount, date, merchant; the
  member's category and note are kept) and clears the marker
  (`resyncDetachedCopies()`). Sync also clears it whenever it updates a copy.
  Copies of a deleted group or a former member stay at their last amount. The
  column remains for now.

## UI

- **Group modal:** a highlighted card under the split preview
  (`PersonalShareOption`, state in `usePersonalShare`) with the previewed share
  and a Personal category picker. Hidden for income; refunds show "Lowers your
  Personal copy by $X" when the original is linked. Unchecking a linked record
  on Edit asks for confirmation, since it deletes a Personal row.
- **Toast** (`usePersonalShareToast`): "Added to Personal" over
  "−$40.00 · Groceries", with **View** and **Undo** (Undo deletes only the Personal copy), plus
  "Updated…" / "Removed…" variants. A failed Undo says the share is still in
  Personal; once the copy is deleted, a failed group refresh is not an Undo failure. `Toast` accepts up to two actions.
- **Group ledger:** a wallet marker on records linked to the viewer's own
  Personal. Hover, keyboard focus or a tap explains it in a tooltip
  (`PersonalShareMark`); tapping it never opens the record. The snapshot's `personal` field carries only the requester's prefs,
  links and maps.
- **Personal ledger:** linked rows are marked two ways (`GroupShareMarks`), on
  phone and desktop rows and in the category detail list: the group's
  emoji (👥 by default) on the category icon's corner (`TxnSymbol`), for spotting them while
  scrolling, and a few words. Desktop rows and the category detail list end the
  line under the merchant with the group's name, e.g. "Date night · Maple House"
  (`RowNote`); a long name is cut with "…", and the share's percentage is in its tooltip.
  Phone rows show only "40%" after the category (`GroupShareInline`), so the
  merchant isn't cut short; members of several groups also see the group's name
  there, and screen readers always hear it. The badge sits on a
  card-coloured disc, so it never blends into the category icon; `.origin-badge`
  exempts it from the rule that strips fills behind lone icons
  (`cozy-workspaces.css`). The badge uses the `bg-card` token, so it
  follows every appearance and mode.
- **Personal edit form:** for a linked copy, the amount entry, type control and
  date field are replaced by a read-only **From group** panel
  (`GroupLinkPanel`, via `TransactionEntryFields`' `lockedValues`): the share
  with a lock icon, the date, the full amount and any refund share. Its info
  icon (`InfoTip`: hover or focus, tap on touch) says the values come from the
  group and that they change by editing the record in the group. Personal
  Overview/Transactions show one-time notices (`group_personal_notices`) and a
  reminder when shares landed in Uncategorized (`GroupShareNotices`).
  - Two or more notices of one kind share a single summary card ("10 shares were
    removed") that lists them and clears together. Up to 50 (`MAX_NOTICES`) load at
    once, newest first; any beyond that appear on a later visit.
  - The "added from others" notice is sent once per member and group, so it
    names the group rather than the first record: later shares are never
    mentioned, and the record's name can change after the notice is stored.
    The "voided" notice keeps the record's name. A record without one stores the
    group's name, so the alert says "An expense in Maple House was deleted".
    Whoever deleted the record gets no notice, since the toast already said so
    (`needsRemovalNotice`).
  - The Uncategorized reminder is a button: with one share it opens that row's
    editor (phone screen or desktop modal); with several it applies the
    existing Uncategorized filter on Transactions.

## Move to group

A purchase already in Personal can become a group expense, so nobody has to sync or
share their own accounts. It covers typed, imported and bank purchases, one at a time or
[several at once](#move-several-at-once).

- **Where:** **Move to group** in the row's … menu and in the transaction editor, on
  phones and desktop (`useMoveToGroup`). Only expenses have it, and only when the person
  has an active group. Income, transfers, payments, reimbursements and group shares don't
  (`canMoveToGroup`). Unsaved edits in the editor are saved before the move opens.
- **The form** (`MoveToGroupDialog`) is the ordinary group form with the merchant, amount
  and date filled in and the person as payer. With one group it is already chosen; with
  several nothing is, because a wrong guess would share a private purchase. The category
  starts from what the group uses for that merchant, else one with the same name
  (`moveGroupCategory`). A line under the share option says what Personal will keep.
- **Confirmation:** the save button first asks, repeating what Personal keeps and that the
  whole group will see the expense. It is asked only once the form can be saved, and Cancel
  returns to the form unchanged.
- **The save** is the group's `entry` operation plus `movePersonalId`. `mutateGroup` deletes
  the purchase (`takePurchases`), records the expense and adds the share in one database
  transaction, so a failure changes nothing. A purchase that is already gone fails the
  save, and a retried request returns the first result, so it can never move twice.
- **Private details:** the note, business, budget exclusion, schedule link and round-up
  mark go to the person's own share (`keepPrivateDetails`). The group never receives them,
  the bank account, or the fact that the record was moved.
- **Without a share** ("Add my share to Personal" off, or a share of zero) the purchase
  leaves Personal completely. If it has a private note, the form says that is deleted too.
- **Bank purchases:** the bank record becomes `dismissed`, so the bank never adds it back. The
  person's own [Accounts page](bank-sync.md#accounts-page) keeps listing it, with the group's name.
- **No undo.** Delete the group expense and add the purchase to Personal again by hand.
  Importing an old statement that contains the purchase can also add it again.

### Move several at once

- **Where:** **Move to group** for a selection in Personal Transactions: the phone's
  **Actions** menu and the desktop **Edit multiple** bar (`useBulkMove`). It shows when the
  person has an active group. When some of the selection can't move, such as income or
  group shares, those records stay in Personal and the dialog says how many.
- **When nothing selected can move**, the button stays but is disabled, with the reason
  beside it (`BulkMoveButton`, `moveBlock()`): "Already in a group" when every record is a
  group share, otherwise "Only your own expenses can move". It is visible text because
  phones have no hover, and a missing button looked like a missing feature.
- **The dialog** (`BulkMoveDialog`) shares the group picker with the single move
  (`useMoveTarget`). The person is the payer, and each expense follows the group's split
  rules. Amounts, dates and merchants can't be edited there.
- **Categories:** each purchase is matched as in the single move. Purchases without a match
  all get one group category, which must be chosen before saving.
- **Share:** one "Add my share to Personal" choice covers all of them, showing the total.
  Each share keeps its purchase's own Personal category; without one, the usual rules
  pick it. Unlike the single form, this doesn't change the remembered category pairs,
  because nobody chose them.
- **The save** is one `movePurchases` operation of up to 200 purchases
  ([`move-many.ts`](../src/lib/group-personal/move-many.ts)). It sends only ids and
  categories; the server reads the rest from the purchases. Everything is in one database
  transaction, so if one can't move, none do, and a retried request can't move them twice.
- **What the group sees:** one "Added records" activity (`entriesAdded`) and one alert with
  the number of expenses, not that they were moved.

## API

| Route                                       | Purpose                                                               |
| ------------------------------------------- | --------------------------------------------------------------------- |
| `POST /api/groups/[id]` (`entry` operation) | Accepts `personalShare` and `movePersonalId`; returns `personalShare` |
| `GET/PUT/DELETE /api/groups/[id]/personal`  | Read/save own prefs; remove own linked shares                         |
| `GET/POST /api/group-personal/notices`      | Unseen notices; mark seen                                             |

Prefs and removals never bump the group revision — they are personal data.

## Privacy and safety

- Group APIs return only the requester's own Personal context; Personal APIs
  never expose other members' shares or settings.
- No group row is created, changed or deleted by syncing shares. Move to group creates
  only the expenses that the person chooses and saves themselves.
- Account deletion cascades the member's copies, links, maps, prefs and
  notices; group history is untouched.
- Personal CSV export includes the copies; group CSV is unchanged.

## Known limits

- **Statement import double counting:** importing a card statement too adds the
  full $100 next to the $40 share; exclude or delete one by hand for now. A
  connected bank asks instead: see [Check these](bank-sync.md#check-these).
- No back-fill of records saved before a member turned this on.
- Copies are added for imported and bulk-copied records too, bounded by one row
  per member per record.

## Tests

`share.test.ts`, `preview.test.ts`, `move-plan.test.ts` and `validation.test.ts` cover the pure
rules. `locked.test.ts` covers which edits the lock rejects.
`sync.integration.test.ts` covers settings gating, refunds, void, the
read-only share and the one-time re-sync, rollback, group/account deletion and removal; like the other
group integration suites it runs only with `GROUP_TEST_DATABASE_URL` pointing at
a `sprout_groups_test_N` database.
