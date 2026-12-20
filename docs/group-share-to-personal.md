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

| Setting                              | Default | Effect                                                    |
| ------------------------------------ | ------- | --------------------------------------------------------- |
| Show "Add my share to Personal"      | On      | Shows the option in the group Add/Edit modal.             |
| Checked by default                   | On      | Starting state; then remembers the member's last choice.  |
| Also add my share when others record | On      | Copies are added for records other members create.        |
| Default Personal category            | none    | Fallback when no remembered or same-name category exists. |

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

| Group change                                            | Linked Personal row                                      |
| ------------------------------------------------------- | -------------------------------------------------------- |
| Amount, custom split, split rules, Split & settle apply | Amount → new share                                       |
| Refund added / edited / voided                          | Amount → share − refund share                            |
| Date, merchant                                          | Updated                                                  |
| Category                                                | Unchanged (the Personal category is the member's choice) |
| Record voided                                           | Row deleted; one-time "removed — voided" notice          |
| Member leaves the group                                 | Link kept; no further updates                            |
| Group deleted                                           | Row kept; link's group/entry set to null                 |
| Member edits the copy's amount or date                  | `detached_at` set; sync stops; **Re-sync** relinks       |

Another member's edit can change my copy; that's intended.

## UI

- **Group modal:** a highlighted card under the split preview
  (`PersonalShareOption`, state in `usePersonalShare`) with the previewed share
  and a Personal category picker. Hidden for income; refunds show "Lowers your
  Personal copy by $X" when the original is linked. Unchecking a linked record
  on Edit asks for confirmation, since it deletes a Personal row.
- **Toast** (`usePersonalShareToast`): "Added −$40.00 to Personal · Groceries"
  with **View** and **Undo** (Undo deletes only the Personal copy), plus
  "Updated…" / "Removed…" variants. A failed Undo says the share is still in
  Personal; once the copy is deleted, a failed group refresh is not an Undo failure. `Toast` accepts up to two actions.
- **Group ledger:** a wallet marker on records linked to the viewer's own
  Personal. Hover, keyboard focus or a tap explains it in a tooltip
  (`PersonalShareMark`); tapping it never opens the record. The snapshot's `personal` field carries only the requester's prefs,
  links and maps.
- **Personal ledger:** linked rows carry a group tag (`TxnTags`); the edit form
  shows a **From group** panel (`GroupLinkPanel`) with full amount, share and
  refund share, a detach warning, and Re-sync for detached copies. Personal
  Overview/Transactions show one-time notices (`group_personal_notices`) and a
  reminder when shares landed in Uncategorized (`GroupShareNotices`).
  - The "added from others" notice is sent once per member and group, so it
    names the group rather than the first record: later shares are never
    mentioned, and the record's name can change after the notice is stored.
    The "voided" notice keeps the record's name (falling back to the group's).
  - The Uncategorized reminder is a button: with one share it opens that row's
    editor (phone screen or desktop modal); with several it applies the
    existing Uncategorized filter on Transactions.

## API

| Route                                             | Purpose                                                               |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| `POST /api/groups/[id]` (`entry` operation)       | Accepts `personalShare`; returns `personalShare` result for the toast |
| `GET/PUT/DELETE /api/groups/[id]/personal`        | Read/save own prefs; remove own linked shares                         |
| `POST /api/group-personal/[transactionId]/resync` | Recompute and relink a detached copy                                  |
| `GET/POST /api/group-personal/notices`            | Unseen notices; mark seen                                             |

Prefs and removals never bump the group revision — they are personal data.

## Privacy and safety

- Group APIs return only the requester's own Personal context; Personal APIs
  never expose other members' shares or settings.
- No group row is created, changed or deleted by this feature.
- Account deletion cascades the member's copies, links, maps, prefs and
  notices; group history is untouched.
- Personal CSV export includes the copies; group CSV is unchanged.

## Known limits

- **Bank import double counting:** importing the card statement too adds the
  full $100 next to the $40 share; exclude or delete one by hand for now.
- No back-fill of records saved before a member turned this on.
- Copies are added for imported and bulk-copied records too, bounded by one row
  per member per record.

## Tests

`share.test.ts`, `preview.test.ts` and `validation.test.ts` cover the pure
rules. `sync.integration.test.ts` covers settings gating, refunds, void,
detach/re-sync, rollback, group/account deletion and removal; like the other
group integration suites it runs only with `GROUP_TEST_DATABASE_URL` pointing at
a `sprout_groups_test_N` database.
