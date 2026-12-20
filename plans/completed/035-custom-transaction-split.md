# 035 — Custom split on a single group transaction

**Status:** Built 2026-12-19. Standing doc:
[`docs/split-and-settle.md`](../../docs/split-and-settle.md#custom-split-on-one-record).

> **Changed while building:** the editor is collapsed by default, also when
> editing. Snapshots store an optional `customMethod` instead of `source` +
> `method`. Moving an expense to shared funds clears its custom split.

## Problem

In a group, every member-paid expense is split by its **category rule** (child
rule → parent rule → group baseline; see [Split & Settle](../../docs/split-and-settle.md)).
There is no way to say "this one dinner is 30% / 70%" without changing the
whole category's rule, which would also change every future estimate for that
category. Members need a one-off override on a single record that leaves the
category rules alone.

## Goal

- Any active member can give one expense a **custom split** from both the
  **Add transaction** and **Edit transaction** modals (desktop dialog and the
  mobile sheet).
- Three ways to enter it:
  - **Percent** — e.g. You 30% · Alex 70%
  - **Amount** — exact dollars, e.g. You $12.00 · Alex $28.00
  - **Shares** — whole-number parts, e.g. You 1 · Alex 2 (⅓ / ⅔)
- The custom split wins over the category rule for that record only — in the
  form preview, record rows, the Split & settle calculator and saved results.
- **Reset** returns the record to its category rule.
- The custom split is **kept when the amount or category is edited later**
  (see "Amount edits" for how Amount mode handles a changed total).
- Nothing else about the explicit Split workflow changes: saving a record still
  never allocates debt by itself; Split & settle still applies results.

### Out of scope (v1)

- Bulk "set custom split" on selected rows, and an import-file column.
- Editing a custom split from Split & settle rows (the modals are the entry
  point; rows only display it).
- Custom splits on income or shared-funds expenses (they create no debt).
- Custom splits typed directly on a refund — refunds keep following their
  original expense's shares, as today.

## How it works today (relevant pieces)

| Piece | Where |
|---|---|
| Category rules, baseline | `group_category_splits` + `group_category_split_weights`, `group_split_defaults` |
| Rule resolution | `resolveWeights()` in `src/lib/groups/split.ts` |
| Calculation | `calculateSplit()` in `split.ts` → `allocate()` in `accounting.ts` |
| Saved result | `group_split_results.snapshot` (amount, category, payer, shares…) |
| Estimate on form/rows | `estimateExpenseSplit()` / `transactionSplitBreakdown()` in `split-breakdown.ts` |
| Edit → review prompt | `financialEdit()` in `split.ts`; "Include this edit in the next split" in `EntryForm.tsx` |
| Legacy column | `group_entries.split_method` (`equal`/`percentage`), unused by the calculator today |

`allocate(amount, weights)` already divides by the **sum of the weights** and
hands out leftover cents deterministically. That means all three modes reduce
to one call with no new rounding code:

| Mode | Values stored | Passed to `allocate()` | Extra rule |
|---|---|---|---|
| Percent | basis points (3000 = 30%) | as-is | must sum to 10000 |
| Shares | whole numbers (1, 2) | as-is | sum > 0 |
| Amount | cents (1200) | as-is | must sum to the record's amount |

Money stays integer cents end-to-end; only `formatMoney()` formats it.

## Design

### 1. Data model

Two normalized tables, mirroring the category rule tables so member references
keep their foreign keys:

```
group_entry_splits
  entry_id   uuid pk → group_entries.id (on delete cascade)
  group_id   uuid    → groups.id (on delete cascade)
  method     text    CHECK IN ('percentage', 'amount', 'shares')

group_entry_split_values
  id         uuid pk
  entry_id   uuid → group_entry_splits.entry_id (on delete cascade)
  member_id  uuid → group_members.id
  value      integer CHECK value >= 0
  UNIQUE (entry_id, member_id)
```

- **A `group_entry_splits` row = custom split. None = follow the category rule.**
- Every participating member gets a value row, including zeros, so "All Alex"
  is explicit (Alex 10000, me 0).
- Per-method bounds are enforced in validation (percent ≤ 10000; shares ≤ a
  sane cap, e.g. 1000; amount ≤ the record amount).
- Generated via `npm run db:generate` + `db:migrate` (never hand-written). No
  existing rows are rewritten. Update `docs/er-diagram.md`.
- `group_entries.split_method` stays as-is (legacy); not repurposed.

### 2. Domain logic (`src/lib/groups/`)

- `GroupEntry` DTO gains
  `customSplit: { method: "percentage" | "amount" | "shares"; values: { memberId: string; value: number }[] } | null`.
- New pure helper `entryWeights(entry, categories, rules, baseline)` in
  `split.ts`: custom values when present, otherwise `resolveWeights(...)`.
  `calculateSplit()`, `estimateExpenseSplit()` and `transactionSplitBreakdown()`
  all call it — one source of truth, so the modal preview, row breakdowns and
  the calculator never disagree.
- New pure helper `customSplitIssue(split, amountCents, activeMemberIds)` that
  returns `null` or a reason (`"total"`, `"amountMismatch"`, `"formerMember"`,
  `"empty"`). Used by both the modal (to explain and block Save) and server
  validation (to reject), so the rules live in one place.
- `SplitSnapshot` gains `source: "rule" | "custom"` and, when custom, the
  `method`, so saved results and CSV exports show *why* a record split that
  way. Old snapshots without the field read as `"rule"`.
- `financialEdit()` treats an added, removed or changed custom split as a
  financial edit, so an already-calculated record gets the existing "Include
  this edit in the next split" review — old debt is never silently rewritten.
- Refunds of a custom-split expense keep using `refundShares()` against the
  original's calculated shares — no change needed.

### 3. Amount edits and category edits

- **Category change:** custom split is kept unchanged (it's independent of
  the category).
- **Amount change, Percent or Shares mode:** kept unchanged; amounts are
  recomputed by `allocate()`.
- **Amount change, Amount mode:** the stored dollar values no longer add up.
  The modal shows "Splits add up to $40.00 of $45.00" and blocks Save until
  fixed, offering one-tap **Scale to $45.00** (proportional, via `allocate()`
  on the old values) or **Switch to percent**. The server rejects a mismatched
  Amount split with the same `amountMismatch` reason. Amount only changes
  through the Edit modal in v1 (bulk edit doesn't touch amounts), so no other
  path can leave a mismatch behind.

### 4. API / repository

- Entry create/update payloads accept optional `customSplit` (`null` = clear,
  omitted = leave unchanged). Written in the same transaction, lock, revision
  check and idempotency receipt as the entry itself (`entries.ts`).
- Validation (`validation.ts`): only for `kind: "expense"` with a member payer;
  members must be **active** members of the group; `customSplitIssue()` must
  return `null`.
- Group snapshot read joins the new tables so every client gets `customSplit`.
- Copy-to-another-group drops the custom split (member IDs belong to the
  source group). Void keeps it for history.
- Activity log records "custom split set/changed/cleared" with before/after.
- Membership changes: a custom split naming a member who has left reports
  `formerMember`; Split & settle shows the record as needing a valid split and
  can't apply it until edited. Already-saved results are untouched.

### 5. UI

The existing read-only Split preview in `EntryForm.tsx` becomes the entry
point, in both Add and Edit:

```
Split                                   By category: Groceries
  You $20.00  ·  Alex $20.00                   [ Customize ]
```

**Customize** expands an inline editor:

```
Split                                           Custom  [ Reset ]
  ( Percent | Amount | Shares )                  ← segmented control
  [ 50/50 ] [ 30/70 ] [ 70/30 ] [ All me ] [ All Alex ]   ← quick picks
  You    [ 30 ] %        $12.00
  Alex   [ 70 ] %        $28.00
                         100% of $40.00 ✓
```

- **Mode switch keeps the split:** switching Percent → Amount → Shares
  converts the current values (e.g. 30/70 of $40 → $12/$28 → 3/7) instead of
  clearing them.
- **Two-member groups:** editing one field auto-fills the other in Percent
  and Amount modes (same as the category rule editor). Quick picks set the
  values in whichever mode is active.
- **3+ members:** one field per member and a live total line: "85% of 100%",
  "$34.00 of $40.00", or "6 shares". Save stays disabled with the reason shown
  until `customSplitIssue()` is clear.
- The right-hand column always shows each member's dollar share, computed by
  `allocate()` and shown with `formatMoney()` — no cents math in components.
- Amount fields use the same money input as the transaction amount.
- **Reset** returns to the category rule (clears `customSplit`).
- Uses the shared `SegmentedControl` and `Select`/field primitives; tokens
  only, works in light/dark and every visual theme; touch targets ≥ 44px.
- Extract a shared `SplitValuesEditor` component (reusing the percentage row
  from `GroupSplitSettings.tsx`) so `EntryForm.tsx` and the settings file stay
  under ~500 lines and nothing is copy-pasted.

**Record rows / Split & settle:** a small "Custom" tag next to the split icon
(`SplitBadge` / `GroupSplitBreakdown`) so a one-off is distinguishable from a
category rule. The calculator uses the custom split automatically via
`entryWeights()`.

**Copy:** all new strings through `next-intl` catalogs (en + fr).

## Build slices

1. **Schema + domain** — tables, generated migration, DTO field,
   `entryWeights()`, `customSplitIssue()`, snapshot `source`/`method`,
   `financialEdit()` change. Unit tests: resolution order; each mode's cent
   totals (e.g. $40.01 at 30/70, 1:2 shares, exact amounts); zeros; Amount
   mismatch; refund of a custom-split expense; edit-review triggering.
2. **API + persistence** — create/update/read, copy/void behavior, activity
   log, CSV export columns. PostgreSQL integration tests
   (`node scripts/test-groups-db.mjs`): permissions, revision conflicts,
   clearing, former member, Amount mismatch rejection.
3. **UI** — `SplitValuesEditor`, wired into Add and Edit (desktop dialog +
   mobile sheet), mode conversion, quick picks, Scale/Switch actions on amount
   change, "Custom" tag on rows and in Split & settle. Component tests.
4. **Docs + verification** — update `docs/split-and-settle.md`,
   `docs/groups.md`, `docs/group-transactions.md`, `docs/er-diagram.md`;
   browser check at desktop and phone sizes in light/dark.

## Decisions (2026-12-12)

1. **Entry modes:** Percent, Amount and Shares in v1.
2. **Where:** both the Add and Edit transaction modals.
3. **Later amount/category edits:** keep the custom split (Amount mode asks
   to rebalance when the total changes).
4. **Bulk / import:** not in v1.

## Remaining question

- Migration needs a live `DATABASE_URL_UNPOOLED` for `npm run db:generate`; if
  the build environment doesn't have it, the user runs that step.
