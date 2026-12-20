# Split & Settle

The group settlements workspace separates original records, saved percentage
preferences, replaceable calculation results, and actual repayments. Creating, importing, copying
or editing an original no longer automatically allocates it. Personal ledgers
are unchanged.

## Workspace and preferences

Group Settings no longer contains percentage settings. The Split workspace has
a collapsed Split rules section above the calculator on desktop and mobile.
It always shows the group baseline and only shows category rows whose effective
percentages differ from their immediate parent's effective percentages. It does
not show inheritance-source labels. The editor still offers every category.

All active group members save preferences on the server, including zero-percent shares.
Two members initially share equally; larger groups use deterministic integer
basis points summing to 10000. Existing custom defaults are retained. A child
rule overrides its parent; a parent rule overrides the group baseline. Resetting
a category removes its explicit override. Equal-valued explicit overrides may
be hidden in the summary, but remain explicit until reset in the editor.
Membership changes require repairing incompatible saved percentage rules before
calculating affected records. Former members retain historical calculated shares.

Group categories support one child level, configured in Group Settings. Parent
references must be to an active top-level category in the same group; cycles,
self-reference and a third level are rejected. Category display names include
the parent where needed. Existing categories remain top-level.

## Custom split on one record

Any active member can give a single member-paid expense its own split from the
Add or Edit transaction form, without changing the category rule. It wins over
every rule for that record only: in the form preview, record rows, Personal
shares and the calculator. `entryWeights()` in `src/lib/groups/split.ts` is the
only place that decides between the two.

| Method  | Stored value         | Must add up to     |
| ------- | -------------------- | ------------------ |
| Percent | basis points         | 10000              |
| Amount  | integer cents        | the expense amount |
| Shares  | whole parts (0–1000) | more than zero     |

All three are ratios, so `allocate()` still hands out every cent. The rules live
in `src/lib/groups/custom-split.ts` and are shared by the form, the server and
Split & settle.

- **The editor is collapsed by default.** The form shows a summary with
  **Customize**; **Done** collapses it and **Reset** returns to the category rule.
  It opens by itself only when the split needs fixing.
- Switching method converts the current split. In a pair, percent and amount
  fill in the other person. Quick picks read as signed-in member / other member.
- Category, date and payer edits keep the split. A new total keeps percentages
  and shares; dollar amounts must be rebalanced (**Scale to…** or **Switch to
  percent**) before saving, and the server rejects a mismatch.
- Adding, changing or clearing it on a calculated record is a financial edit, so
  the old result stays until the edit is included in a split.
- **Changing Paid by changes who is owed, not anyone's share.** Personal copies
  record shares, so they don't move. Moving an expense to shared funds removes
  its custom split.
- Refunds follow their expense. Income and shared funds can't have one.
- If a member with a share leaves, the record can't be calculated until its
  split is set again; other edits still save. Members who join later owe nothing
  on it.
- Copying to another group drops it, because members differ. Voiding keeps it.
- A **Custom** tag marks these records. Snapshots store `customMethod`, and the
  audit CSV has a **Custom split** column.

Not available in bulk edit, imports or directly on Split & settle rows.

## Periods and calculations

Select one or more calendar months, Monday–Sunday weeks (showing exact dates),
or an inclusive custom date range. Nonadjacent months do not include intervening
months. Calculations use the full authorized report ledger, never only a paged
transaction list. Choose which eligible member-paid expenses/refunds to include;
income and shared funds do not create settlement obligations.

The preview shows selected member shares separately from projected all-time
settlement balances, which include other saved calculations and actual payments.
Applying replaces the latest result for each included record; repeated or
intersecting ranges cannot add a second copy of its debt. Unselected calculations
and repayments remain unchanged. Originals retain their author, amount, category,
payer, date and version. A small accessible icon marks saved calculations.

Linked refunds and their original expense are one calculation unit, including
family members outside the selected period. The workspace discloses these
extra rows and applies inclusion/exclusion to the family together. Refund shares
use remaining original member capacities in chronological/ID order, preserving
cumulative caps and every cent. Financial edits retain the original refund cap
and date-order validation.

## Edited calculated records

Editing amount, category, payer, date, custom split or settlement eligibility offers **Include
this edit in the next split**, initially checked. Saving never changes the old
calculation or real repayments. Checked edits have a non-blocking review icon;
unchecked edits retain the result and are marked excluded without a reminder.

At a later Split containing a pending record, choose Include or Keep previous
result. The latter acknowledges this edit, retains the old financial snapshot,
and excludes it from automatic future range recalculations. An explicit Include
can bring it back. Another financial edit creates a new review decision. Mere
merchant/note edits do not reset that decision. Linked families cannot bypass
pending or excluded reviews by selecting another family member.

Acknowledgement and allocation replacement happen under the existing group lock,
revision conflict checks and idempotency receipt. The server checks record
versions and same-group members/categories. Audit events keep before/after
calculation snapshots; only the latest result contributes to balances.

Existing legacy `group_entry_shares` remain a read-compatible calculation until
an explicit Split replaces them. Before editing a legacy calculated record,
the old financial state is materialized into `group_split_results`, preventing
an edit from changing the amount or payer behind an acknowledged old result.
CSV exports include saved shares, the calculation snapshot and review state so
an original amount and a retained old calculation are distinguishable.

## Navigation and display preferences

The group header retains previous/next month arrows. Clicking its central month
label opens the shared date calendar with month/year selection; choosing a day
in Transactions filters that exact date across the full report ledger, and Show
full month clears it. Month selection/arrow navigation clears the day filter.
Other group screens jump to the chosen month without changing their scope to a
day. Both visual themes share this behavior.

Edited group records highlight for three days by default. **Highlight edited
records for 3 days** is available in group and personal Settings. This is a
browser preference (`sprout-edited-highlight`, `off` to disable), restored by the
store provider; storage failures do not block use. Turning it off hides both
the edit background and recent-edit caption, independently of split review icons.

## Storage and verification

Generated migration `0024_faithful_makkari` adds `group_split_results` after the
existing 0022 category-rule and 0023 hierarchy migrations; no originals or legacy
shares are rewritten or deleted. See [ER diagram](er-diagram.md).

Unit tests cover rule compression/inheritance, exact totals, zero shares,
independent snapshots, repeated calculation, refund rounding and inclusive
calendar boundaries. PostgreSQL integration tests exercise server persistence,
permissions, revision conflicts, acknowledgements, and preservation of financial
history. Run `node scripts/test-groups-db.mjs` for the isolated database suite.

## Entry ordering and recorded time

Both ledgers expose the existing immutable `created_at` as ISO `createdAt`.
Default date ordering uses reporting day descending, then creation timestamp
descending, then stable ID. Backdating a new entry places it first within its
chosen day, and editing an existing entry does not bump its position. Personal
server pagination applies this ordering before its limit; date-sort controls
and the shared calendar agenda use the same comparator. Explicit merchant,
category or amount sorts still follow their selected key.

Group rows, personal table/mobile rows and calendar agendas show creation time
as secondary 10px `text-subtle` metadata, separate from the reporting date. The
timestamp uses the device's local time and selected app language; a tooltip
contains the full timestamp. Legacy in-memory rows without creation metadata
omit it rather than inventing a recorded time. Personal month headers also use
the shared central calendar; exact-day transaction selection uses the existing
date filters, while full-month selection and arrows clear them.

The entry form shows a [Split preview](group-transactions.md#split-breakdown)
for member-paid expenses, which [can be customized](#custom-split-on-one-record). Saving the original record makes it a candidate
for calculation in the Split workspace. The edit-only next-split review option is
shown only when a previously calculated financial record changes.

Bulk category/date edits and confirmed category merges use the same snapshot
review helper as the entry editor. Previous debt stays unchanged; these edits
queue optional review. Normalized category percentage tables remain shared with
the category organizer rather than introducing duplicate rule storage.

## Balance-first workspace

Saved all-time balances lead Split & settle, with plain-language amounts rather
than unexplained signs. Suggested repayment cards open a prefilled draft; a
separate Record repayment action supports partial payments and other actual
transfers. Neither action sends money. The summary explains that uncalculated
or edited records can still require split review. Member-by-member balances are
available in a disclosure below the suggestions.

Split expenses and Payments have separate views. Switching views preserves
in-progress calculation decisions. Split rules are collapsed by default. The
calculator shows All, Changed, New and Calculated record counts, prioritizes
changed records, and offers Include shown / Keep previous or skip shown actions.
These bulk choices affect only the displayed records and their linked refund
families, including family members outside the chosen period or filter. They
never save or allocate until the user reviews and applies the split.

A separate themed preview distinguishes shares for the selected records from
the projected overall balance, which still includes previous saved splits and
actual repayments. The review action stays above mobile navigation; invalid
periods, unresolved edits, invalid ratios and archived groups cannot apply.

Repayments and reversals use the shared responsive themed dialog, replacing the
native reversal prompt. All active members can record and reverse payments; recording for other or former
members requires the same audit reason regardless of role. Recording respects duplicate acknowledgements, and updates balances only
after a successful server write. Reversal requires a reason and preserves the
original history. Errors retain dialog drafts and reasons. Server permissions,
accounting, integer cents, revision checks and idempotency remain unchanged.

## Shares on each record

Each record can show a read-only breakdown below its payer and status. Included
records use the same projected allocation as the review dialog, including the
rounding and caps for linked partial refunds. A result that matches the current
saved shares stays labelled **Saved split**. Rows awaiting a decision or keeping
the previous result show historical shares when available. New estimates use
the effective category rule and require valid member weights.

The signed-in member appears first. On a wide record the summary shows up to
three shares in columns. Narrow records, including mobile, show two shares by
default. The **more** control expands the remaining names and amounts inline and
can collapse them again without changing the record's inclusion. The layout
uses the row's available width so the Period sidebar and long names can coexist
with the breakdown.

## Record table and review controls

The Split expenses toolbar groups the selected period, search, payer/category
filters and bulk actions. The period button focuses the inline date controls in
the desktop side panel or opens a date draft on mobile. On narrow layouts,
Split rules follows the records. The search focus
indicator follows the rounded container, including the search icon.

Desktop records use a bordered table with column headings and hairline
separators. Wide tables show member shares in their own column. When the
available table width shrinks, the share breakdown sits below the record's
metadata. Phones use the same data as cards inside a single bordered list.
Expanded shares, linked records and previous-result review actions remain
inside their record divider. The included state uses a theme-aware fill.

The desktop table footer combines the selection count, net selected amount and
Review split action. The mobile review bar stays reachable near the bottom and
returns to document flow when the app detects a keyboard. Saved balances use a
smaller summary when the signed-in member has no outstanding balance. An
outstanding balance links to Payments even when there are unreviewed records.

Wide rows use **Estimated** or **Saved** under the Split column heading. Desktop
share amounts sit next to the member names, while mobile keeps the amounts
aligned along the right edge of the breakdown.
