# 035 — Custom split on a single group transaction

**Status:** Proposed. No implementation yet; waiting for answers to the open
questions below.

## Problem

In a group, every member-paid expense is split by its **category rule** (child
rule → parent rule → group baseline; see [Split & Settle](../docs/split-and-settle.md)).
There is no way to say "this one dinner is 30% / 70%" without changing the
whole category's rule, which would also change every future estimate for that
category. Members need a one-off override on a single record that leaves the
category rules alone.

## Goal

- Any active member can give one expense a **custom split** (percentages per
  member) from the add/edit transaction form.
- The custom split wins over the category rule for that record only — in the
  form preview, record rows, the Split & settle calculator and saved results.
- Removing the custom split returns the record to its category rule.
- Nothing else about the explicit Split workflow changes: saving a record still
  never allocates debt by itself; Split & settle still applies results.

### Out of scope (v1)

- Exact-amount splits ("$12 / $28"). Percentages only; see Q1.
- Custom splits on income or shared-funds expenses (they create no debt).
- Custom splits typed directly on a refund — refunds keep following their
  original expense's shares, as today.
- Setting a custom split from import files or bulk edit (see Q4).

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

Weights are integer basis points (0–10000, summing to 10000), validated by
`validWeights()`. Money stays integer cents; `allocate()` already distributes
remainders deterministically.

## Design

### 1. Data model

Add one normalized table, mirroring the category weight table so member
references keep their foreign keys:

```
group_entry_split_weights
  id         uuid pk
  entry_id   uuid → group_entries.id (on delete cascade)
  group_id   uuid → groups.id (on delete cascade)
  member_id  uuid → group_members.id
  weight     integer  CHECK 0..10000
  UNIQUE (entry_id, member_id)
```

- **Rows present = custom split. No rows = follow the category rule.**
- Zero-percent members are stored explicitly (same as category rules), so
  "100% Alex" is two rows: Alex 10000, me 0.
- Generated via `npm run db:generate` + `db:migrate` (never hand-written). No
  existing rows are rewritten. Update `docs/er-diagram.md`.
- `group_entries.split_method` stays as-is (legacy). We do not repurpose it,
  to avoid mixing old meaning with the new override.

### 2. Domain logic (`src/lib/groups/`)

- `GroupEntry` DTO gains `customSplit: SplitWeights | null`.
- New pure helper `entryWeights(entry, categories, rules, baseline)` in
  `split.ts`: `entry.customSplit ?? resolveWeights(entry.categoryId, …)`.
  `calculateSplit()` and `validCategoryWeights()`/`estimateExpenseSplit()` call
  it instead of `resolveWeights()` directly — one source of truth, so the
  form preview, row breakdowns and the calculator can never disagree.
- `SplitSnapshot` gains `source: "rule" | "custom"` so saved results and CSV
  exports show *why* a record was split that way. Old snapshots without the
  field read as `"rule"`.
- `financialEdit()` treats a changed custom split (added, removed or different
  weights) as a financial edit, so an already-calculated record gets the
  existing "Include this edit in the next split" review — old debt is never
  silently rewritten.
- Validation (`validation.ts`): custom split allowed only for `kind:
  "expense"` with a member payer; weights must pass `validWeights()` against
  the group's **active** members; total exactly 10000.
- Membership changes: a custom split naming a member who has left behaves like
  an invalid category rule today — the record shows "needs a valid split" in
  Split & settle and cannot be applied until edited. Already-saved results are
  untouched.

### 3. API / repository

- Entry create/update payloads accept optional `customSplit: { memberId,
  weight }[] | null` (`null` = clear). Written in the same transaction, lock,
  revision check and idempotency receipt as the entry itself
  (`entries.ts`).
- Group snapshot read joins the new table so every client gets `customSplit`.
- Copy-to-another-group drops the custom split (member IDs belong to the
  source group). Void keeps it for history.
- Activity log records "custom split set/cleared" with before/after weights.

### 4. UI

**Add/edit transaction form (`EntryForm.tsx`)** — the existing read-only Split
preview becomes the entry point:

```
Split                                   By category: Groceries
  You 50%  ·  Alex 50%                         [ Customize ]
```

Tapping **Customize** expands an inline editor:

```
Split                                         Custom  [Reset]
  [ 50/50 ] [ 30/70 ] [ 70/30 ] [ All me ] [ All Alex ]   ← quick picks (2-member groups)
  You    [ 30 ] %      $12.00
  Alex   [ 70 ] %      $28.00
                       Total 100%
```

- Two-member groups: editing one percentage auto-fills the other (same
  behavior as the category rule editor in `GroupSplitSettings.tsx`). Quick
  picks mirror the payer ("All me" / "All {name}").
- 3+ members: one percentage field per member, live total, save disabled until
  it equals 100%.
- Amount column uses `allocate()` + `formatMoney()` — no cents math in the
  component.
- **Reset** returns to the category rule.
- Reuse the percentage-field row from `GroupSplitSettings` by extracting a small
  shared `SplitWeightsEditor` component (keeps both files under ~500 lines
  and avoids copy-paste).
- Desktop dialog and the mobile transaction sheet both use the same editor.

**Record rows / Split & settle** — a small "Custom" tag next to the split
icon (`SplitBadge`/`GroupSplitBreakdown`) so people can tell a one-off apart
from a category rule. The calculator's preview uses the custom weights
automatically via `entryWeights()`.

**Copy:** all new strings go through `next-intl` catalogs (en + fr), with
`ux-copy` review.

## Build slices

1. **Schema + domain** — table, migration, DTO field, `entryWeights()`,
   snapshot `source`, `financialEdit()` change, validation. Unit tests for
   resolution order, cent totals (e.g. $40.01 at 30/70), zero shares, refund
   inheritance from a custom-split original, and edit-review triggering.
2. **API + persistence** — create/update/read, copy/void behavior, activity
   log, CSV export column. PostgreSQL integration tests
   (`node scripts/test-groups-db.mjs`): permissions, revision conflicts,
   clearing, former-member handling.
3. **UI** — extract `SplitWeightsEditor`, wire into `EntryForm` (desktop +
   mobile), "Custom" tag on rows and in Split & settle. Component tests.
4. **Docs + verification** — update `docs/split-and-settle.md`,
   `docs/groups.md`, `docs/group-transactions.md`, `docs/er-diagram.md`;
   browser check at desktop and phone sizes in both themes.

## Open questions

1. **Percentages only, or exact amounts too?** Recommendation: percentages in
   v1 (fits the existing basis-point model and survives amount edits). Exact
   amounts would need a second storage shape and re-validation whenever the
   amount changes.
2. **Should a custom split be editable from Split & settle rows too**, not only
   the transaction form? Recommendation: form only in v1; add a row action
   later if it's missed.
3. **When the amount or category changes later**, keep the custom split?
   Recommendation: keep it on amount/category edits (it's a percentage), and
   show it in the form so the editor sees it.
4. **Bulk "set custom split" for selected rows, or an import column?**
   Recommendation: not in v1.
