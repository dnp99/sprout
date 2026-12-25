# CSV import

Sprout imports **any** bank/budget-tool CSV (or TSV) export, **repeatably** —
re-running the same or an overlapping export upserts instead of creating
duplicates. Internal money moves (transfers, card/loan payments) are kept out of
budget totals so safe-to-spend and savings math stay correct.

## Categorization rules

Imports first honour the file's own category, then a rule someone made for the
merchant, then what this ledger usually chooses for it, and only then ask AI.
Importing never creates a rule: confirmed categories teach future imports by being
saved on the transactions. See [category-rules.md](category-rules.md).

**Built-in source presets** (auto-detected from headers): the **Sprout
template**, **Monarch**, **YNAB**, **Goodbudget**, **legacy Mint**, and
**American Express** exports. Any other source is handled by mapping the file's
columns to Sprout fields manually. Presets are transaction-history only — Sprout
does not import source budgets, targets, or envelope balances.

**Inverted sign conventions.** Credit-card exports (e.g. American Express) store
a purchase as a **positive** number and a statement payment/credit as negative —
the opposite of Sprout (negative = expense). The Amex preset sets the `signed`
mode's `expensesArePositive` flag to negate it; the manual mapper exposes the same
flag as a "Positive amounts are expenses" checkbox. As a last-resort correction,
the pre-import preview has a **Flip signs** toggle (`ImportMapping.flipSigns`)
that negates every resolved amount, for any source whose convention came out
backwards. Amex "PAYMENT RECEIVED - THANK YOU" rows are recognized by `classify`
as card payments and excluded from the budget, so flipping never turns them into
phantom income.

### Explicit transaction types

The optional **Transaction Type** column lets a spreadsheet preserve behavior
without post-import editing. Accepted values are `Expense`, `Income`,
`Reimbursement`, `Transfer`, and `Payment` (case and surrounding whitespace do
not matter). When present, this column overrides Sprout's normal amount/category
inference. Expenses must use a negative amount; income and reimbursements must
use a positive amount. Transfers and payments are excluded from budget and
report totals. When using Custom mapping, select this column explicitly; leaving
it unmapped makes Sprout infer the type from the amount and category instead.
The downloadable Sprout template includes this column.
CSV exports include the same column, so their transaction behavior survives a
future re-import.

Design intent and history:
[`../plans/completed/002-csv-import-pipeline.md`](../plans/completed/002-csv-import-pipeline.md)
and [`../plans/014-import-presets-acquisition-wedge.md`](../plans/completed/014-import-presets-acquisition-wedge.md).
Schema: [`er-diagram.md`](er-diagram.md).

## Pipeline

Pure steps live in [`../src/lib/import/`](../src/lib/import/) with colocated
tests. `runImport()` orchestrates them in one shot and is used by the `db:import`
script. The web UI splits that orchestration into two halves (see **Derive vs.
persist** below): `deriveResolvedRows()` (read-only) and `persistResolvedRows()`
(the writes), so the import stepper can review and edit rows before anything is
written.

```
read        read-csv.ts        text -> rows; detects comma/tab, strips a BOM
detect      presets/index.ts   score headers -> a preset id or Custom (detectPreset)
preflight   preflight.ts       validate rows -> totals + row-level errors (before any write)
apply-map   apply-mapping.ts   rows + ImportMapping -> normalized rows
                                 amount -> signed cents (never float past here); parse date
classify    classify.ts        derive kind + exclude_from_budget from explicit type/category/amount
dedupe      dedupe.ts          external_id (sha256 of the source row + occurrence); assignExternalIds
resolve     run.ts             source_category -> categoryId (4 layers); income source (deriveResolvedRows)
persist     run.ts             upsert accounts, recompute ids, reconcile, write (persistResolvedRows)
batch       persist.ts         batch upsert on (user_id, external_id)
```

### Derive vs. persist

Editing rows before import means the server can no longer re-derive everything
from the CSV at write time — the user's edits would be lost. So the orchestration
is split (plan 034):

- **`deriveResolvedRows(userId, csv, mapping, categoryMap, opts)`** — parse →
  `buildImportRows` → resolve each row's category (layers 1–3, plus the optional
  AI layer 4) and income source. Income and internal moves are never given a
  suggested category. **No writes**, so it is safe to run for a dry-run preview.
  Returns the resolved rows and the AI-categorized count.
- **`persistResolvedRows(userId, rows)`** — upsert accounts,
  **recompute `external_id` from the final (possibly edited) values** via
  `assignExternalIds` (so an edited merchant/amount/date dedupes correctly, while
  an unedited row recomputes to the identical id), reconcile against prior channel
  captures and [synced bank transactions](bank-sync.md), and batch-upsert.

**Reconciling** skips a row whose exact amount was already recorded within four days. A bank
transaction must also share the row's day or merchant, because there are many more of them
and other cards spend the same amounts. Every transaction the bank reported counts, including
those waiting in Check these, left out or deleted, so a statement cannot bring them back.

`runImport()` is simply derive-then-persist, preserving the one-shot behaviour the
`db:import` script relies on.

### Preview endpoint

`POST /api/import/preview` ([`preview/route.ts`](../src/app/api/import/preview/route.ts))
runs `previewImport()`: it derives the rows (running auto-AI on still-uncategorized
merchants) and returns flat, serializable **`ReviewRow`s** — `clientId` (the
recomputed dedupe id), merchant, signed `amountCents`, ISO `occurredAt`, `kind`,
`excludeFromBudget`, `sourceCategory`, `suggestedCategoryId`, `categorySource`
(`explicit` | `preset` | `rule` | `history` | `ai` | `null`, for the mark beside the category),
`incomeSourceId`, `sourceAccount`, `note`, and `duplicate` (the row a prior
capture would reconcile away). The result is **cached per file, mapping, rules and history**
([`preview-cache.ts`](../src/lib/import/preview-cache.ts)) for 10 minutes, so
re-opening the Review step never re-runs — and re-charges for — the AI pass. The
cache key includes the user id, so one user's preview can never surface another's
rows.

Amount normalization and `external_id` hashing are the two spots that most need
unit tests — a silent bug there corrupts the whole import.

Fully blank spreadsheet padding rows (including delimiter-only lines such as
`,,,,`) are discarded before validation. They do not inflate the detected-row
count or appear as skipped transactions.

## Pre-import review

The Map step is one shared card
([`MappingCard`](../src/components/shared/import-map/MappingCard.tsx), desktop and
mobile): the uploaded file with a trash icon, the detected format as a result line
(the full format picker hides behind **Change format** and opens automatically when
detection isn't confident or Custom mapping is chosen), Ready / Skipped / To
categorize stat tiles from preflight, custom column pickers
([`CustomMappingFields`](../src/components/shared/import-map/CustomMappingFields.tsx)),
an AI switch with an info toggle, and the continue action.

Beside it (below on mobile),
[`MappingPreview`](../src/components/shared/import-map/MappingPreview.tsx) shows a
compact sample, then offers **View all rows**. That dialog is read-only and reads
like a statement: a summary strip (row count, date range, signed total, skipped
count), rows grouped under day headings, and rows preflight rejects faded with
their reason. Type and category are left out because they're set on the Review
step. The dialog can also continue straight to Review.

Merchant names are tidied for display only
([`displayMerchant`](../src/lib/import/display.ts): shouty bank text is
title-cased, codes and short tokens kept), with the bank's original text shown
underneath or as a tooltip. Import dates are parsed as local days (`importDay`)
so `2026-12-09` never renders as Dec 8 west of UTC. Nothing here changes what
gets imported.

### Review step

[`ImportReviewPanel`](../src/components/shared/ImportReviewPanel.tsx) mirrors the
Transactions table on desktop: the same column order (Merchant · Category · Date ·
Amount), header style, 56px rows and category symbol, so rows look the same before
and after import. Phones use the Transactions list itself: the same
`record-list-connected` / `record-row` classes, full screen width with no card
around it, a bold name over a muted "Category · Date" line, the amount, and remove
where Transactions has its ⋯ menu. There, editable parts carry a dotted underline
instead of chips (always on touch screens), and only a missing category shows as
a pill.

- **Row numbers.** A muted number on every row (the Transactions checkbox
  column on desktop, before the icon on phones). It's the row's position in the
  full list, so a row keeps its number while a filter is on; removing a row
  renumbers the rest.
- **Click to edit.** Cells
  ([`ReviewCells`](../src/components/shared/import-review/ReviewCells.tsx)) read as
  text and become an input on click; Enter saves, Escape cancels. To show what is
  editable, hovering a row lifts each editable cell onto a card-coloured chip, and
  the hovered cell gets a primary outline and a pencil. Touch screens have no hover,
  so the chips always show there. The category keeps the Transactions inline-picker
  look; an expense with no category gets the highlighted "Categorize…" pill.
- **Filters.** Chips for All · Needs a category · AI-suggested · Possible duplicates
  (`reviewSummary` / `matchesReviewFilter` in `src/lib/import/display.ts`). Zero-count
  chips hide, and a filter that empties falls back to All. Only expenses count as
  needing a category; income, transfers and payments don't.
- **Source mark.** A small icon beside the category, not a badge under the name, so
  rows stay the same height. It says whether the category came from the file, a
  rule, past choices or AI, and a key above the list names the icons in use.
  Picking a category by hand clears it (the source is preview-only and never sent).
- **Pinned bar.**
  [`ReviewImportBar`](../src/components/shared/import-review/ReviewImportBar.tsx)
  sticks to the bottom: row count · net total · how many need a category, then Back
  and Import. On phones the scroll area's bottom padding already clears the tab bar,
  so no extra offset is needed.
- **Display only.** Names are tidied with `displayMerchant` (which also collapses
  bank padding spaces); editing starts from the stored text. Dates format with
  `formatImportDay`, in local time, because `formatShortDate` formats in UTC and
  would show a local-midnight import day one day early east of UTC.

### Done step

[`ImportComplete`](../src/components/shared/ImportComplete.tsx) is shared by desktop,
mobile and group imports. The stepper stays on screen with every step checked
(`ImportStepper complete`).

- **Header:** "N transactions imported", with a check line underneath: date range ·
  net total · source file. These come from `importedTotals` over the submitted
  rows (the net leaves out transfers and card payments), so the API is unchanged.
- **Tiles:** Added (always shown), plus Categorized by AI, Already captured and
  Internal moves excluded when they're above zero. Groups label the last one
  "Skipped". The tiles use the shared `StatTile`, the same one as the Map step.
- **Uncategorized card:** when anything landed without a category, a card links
  to Transactions filtered to uncategorized rows within the import's date range
  (`importIsoRange`; `txnQuickType` and `webDate*` on both layouts, plus `webTxnType` on desktop
  and `searchDate*` on mobile). Groups have no such filter, so their card only informs. With no
  uncategorized rows, it says "Everything's categorized".
- **No success toast:** the Done step already says the import finished and offers
  the same actions. Once every row has a category, the next visit to Home may show a
  [joke about the file](home-notes.md#after-an-import) instead.

There is no separate confirmation dialog: the Review step is the confirmation,
for Personal and groups alike.

After a successful import, Sprout shows a completion state instead of the
active import form, with the imported, excluded, reconciled, AI-categorized, and
uncategorized counts plus actions to view transactions or import another file.

**Strict parsing.** Money notation is declared per preset (`decimal: "period" |
"comma"`) so a decimal comma can't be misread; `parseMoney` rejects genuinely
ambiguous separators for undeclared/custom input. Dates validate the real
calendar and reject ambiguous slash dates (e.g. `01/02/2026`) unless the preset
gives a format — no reliance on the environment's `Date` parser.

## Column mapping

An `ImportMapping` ([`types.ts`](../src/lib/import/types.ts)) declares how a
source's columns become normalized fields. Amount is normalized to **signed
cents** regardless of source shape, via one of four modes:

- `signed` — one column, sign convention explicit (`expensesArePositive`).
- `debitCredit` — separate debit and credit columns.
- `inflowOutflow` — separate inflow and outflow columns.
- `signedByType` — one positive-magnitude column + a type column whose values
  (`debitValues` / `creditValues`) set the sign (legacy Mint). Preset-only; the
  manual mapper exposes the first three.

The `amountToCents` switch is **exhaustive**, so a new mode can't silently fall
through to an unrelated branch.

## Source presets & detection

**Presets** live in [`presets/`](../src/lib/import/presets/). A preset is an
`ImportMapping` + a category map + `detection` metadata, registered in
[`presets/index.ts`](../src/lib/import/presets/index.ts) — the **one source of
truth** the API, CLI, and both import views resolve through (`getPreset`,
`PRESET_OPTIONS`). `PresetId` is a literal union, so unknown ids fail at compile
time; the server also re-verifies uploaded headers against the chosen preset
(`verifyPresetHeaders`).

`detectPreset(headers, filename)` scores each preset: **required** headers gate
eligibility, **distinctive** headers (disjoint from required) score confidence,
and a filename hint only breaks an exact tie. A unique top scorer with ≥1
distinctive match and a margin ≥1 → `high`; a tie or zero-distinctive top →
`ambiguous` → **Custom** (never a guessed mapping).

| Source           | File           | Amount mode     | Dates       | Category col |
| ---------------- | -------------- | --------------- | ----------- | ------------ |
| Monarch          | CSV            | `signed`        | ISO         | Category     |
| Sprout template  | CSV            | `signed`        | YYYY-MM-DD  | Category     |
| YNAB             | CSV or **TSV** | `inflowOutflow` | MM/DD/YYYY* | Category     |
| Goodbudget       | CSV            | `signed`        | MM/DD/YYYY  | Envelope     |
| Mint (legacy)    | CSV            | `signedByType`  | MM/DD/YYYY  | Category     |
| American Express | CSV            | `signed` (inv.) | DD MMM YYYY | —            |

Fixtures + expected-results manifests live in
[`__fixtures__/`](../src/lib/import/__fixtures__/) and drive
[`presets/registry.test.ts`](../src/lib/import/presets/registry.test.ts). They are
**synthetic**, modeled on documented export formats. _YNAB's date format and
split-transaction rows are locale/plan dependent; a real export in the target
locale (and Goodbudget envelope-transfer rows) should be verified before a source
is treated as fully production-grade._ Saved user mapping profiles remain a future
addition.

## Fill-in Sprout template

The Import screen offers a downloadable `sprout-import-template.csv` beside the
primary CSV browse action inside a dashed drag-and-drop zone (dropping a CSV
anywhere on it starts the import). The step stepper above the card explains the
flow, so the sidebar (below the card on mobile) shows the Why Sprout
highlights instead of repeating the steps. The template is a first-class,
auto-detected preset — no manual mapping after upload. It includes a valid row
for every supported transaction type (Expense, Income, Reimbursement, Transfer,
and Payment) that can be replaced or copied. Its columns are `Date,
Description, Amount, Source, Transaction Type, Category`:

- **Date:** `YYYY-MM-DD`
- **Description:** merchant/payee text
- **Amount:** signed dollars (negative = expense; positive = income or
  reimbursement)
- **Source:** optional account name, such as `Chequing`
- **Transaction Type:** `Expense`, `Income`, `Reimbursement`, `Transfer`, or
  `Payment`; it preserves the intended behavior on import
- **Category:** optional source category; an unmatched label never creates a
  Sprout category. Add the category in Budget first when you want an exact
  spreadsheet label assigned automatically.

## Dedupe & repeatability

Each imported row gets a deterministic `external_id` (sha256 of
`occurred_at | merchant | amount_cents | source_account` + an occurrence counter
so two genuinely identical same-day charges are both kept). A **partial unique
index** on `(user_id, external_id) WHERE external_id IS NOT NULL` makes re-imports
upsert; manual transactions (null `external_id`) are unconstrained.

Because `source_category` / `source_account` are stored, category and account
mapping can be re-run later as a pure update — no re-import.

## Budget correctness

`classify` sets `kind` (`expense | income | reimbursement | transfer | payment`) and
`exclude_from_budget`. Internal moves get `exclude_from_budget = true`, and the
budget/spent/savings math (`src/lib/transactions/repository.ts`) filters them out,
so transfers and card payments don't inflate spending.

Detection uses the source category when present; when an export carries **no
category** (some bank CSVs don't), `isCardOrBillPayment(merchant)` catches card
and issuer bill payments (Amex, Mastercard payment, "Bill Payment", …) by
merchant name. It's kept deliberately tight — e.g. "Mobile Bill Payment" (a real
phone bill) is _not_ matched. Users can always override per-transaction with the
**Exclude from budget** toggle on the edit form.

## Category resolution (four layers)

Default categories now include two levels. Use full paths for repeated child
names, such as `Car / Tickets` (traffic fines), `Fun / Tickets`, or
`Travel / Tickets`. Unique short names still match; ambiguous short child labels
are not exact-matched to an arbitrary category. Root names keep their root
meaning (`Transportation` versus `Travel / Transportation`). Exported category
paths preserve this distinction, and previews use the same resolvable labels.

A raw source category → a Sprout `categories.id`, cheapest layer first:

1. **Exact user-category match** — an explicit source label is matched
   case-insensitively to one of that user's categories before any generic
   classification. For example, an Excel row labelled `Taxi` is assigned to the
   user's `Taxi` category, even if an `Uber → Transport` merchant rule
   exists. Create the desired category before importing if it is not already in
   Sprout.
2. **Static map** ([`category-map.ts`](../src/lib/import/category-map.ts)) — a
   preset's `sourceCategory -> SproutCategoryKey` map (Monarch ships one).
3. **Rules, then usual choices** ([`history.ts`](../src/lib/rules/history.ts)) —
   a rule someone made for the **normalized merchant** (`normalizeMerchant`:
   uppercase, punctuation-split, digit-bearing store/ref tokens dropped), else the
   category this ledger usually gives it.
4. **AI fallback** ([`ai-categorize.ts`](../src/lib/import/ai-categorize.ts)) —
   merchants still uncategorized are sorted into the user's own category names by
   **Claude (`claude-haiku-4-5`, structured output)**, and the saved
   transaction answers for that merchant next time. Anything the
   model can't place stays uncategorized for a quick manual pass.

Whatever stays uncategorized is easy to find afterwards: the **Uncategorized**
filter chip on the Transactions view (and mobile Search) shows the count and lists
exactly those rows for a manual pass.

The AI fallback is **opt-in and best-effort**: if `ANTHROPIC_API_KEY` is unset or
the API call fails, those rows simply import uncategorized — the import never
blocks or errors on it. Enable it via the web toggle or the `--ai` script flag.

## Running an import

**Script** (one-off backfill, runs against the local `develop` Neon branch):

```bash
npm run db:import -- <path.csv> [--preset sprout|monarch|ynab|goodbudget|mint|amex | --map map.json] [--email <user>] [--ai]
```

- `--preset <id>` uses that preset's mapping + category map (defaults to
  `monarch` when neither `--preset` nor `--map` is given). Unknown ids error.
- `--map map.json` supplies a custom `ImportMapping` as JSON.
- `--email` targets a specific user (defaults to the seed user).
- `--ai` enables the Claude categorization fallback.

**In-app:** the web **Import** screen (sidebar) and the mobile **Import** screen
(Settings → Import) share one hook (`components/shared/useImport.ts`): upload →
auto-detect a supported source or map columns → **review & edit** → import.

The in-app flow is a two-request contract (plan 034):

1. `POST /api/import/preview` (session-authed, validates the mapping, caps CSV
   size at ~8MB, accepts an `aiCategorize` flag) returns the resolved `ReviewRow`s
   for the user to inspect and edit — **nothing is written**.
2. `POST /api/import` persists the **reviewed rows** the client sends back
   (`{ rows: EditedImportRow[] }`), not the CSV. Because these rows have passed
   through the client, the route is a fresh trust boundary: `validateEditedRows`
   ([`edited-rows.ts`](../src/lib/import/edited-rows.ts)) hard-validates every row
   — the `categoryId`/`incomeSourceId` must belong to the user, amounts must be
   non-zero safe integers within a ~$10B magnitude bound, dates must be valid ISO
   calendar days, and there are merchant / note / account / row-count caps
   (≤ 50 000 rows). A validation failure returns `400` with the per-row errors and
   writes nothing. No rule is saved; the confirmed categories are the history future imports
   learn from.

The `db:import` script still posts nothing — it calls `runImport` (the one-shot
CSV path) directly.

**The shared hook.** `useImport` ([`useImport.ts`](../src/components/shared/useImport.ts))
drives Personal and group imports as a four-step stepper via a `step`
(`"upload" | "mapping" | "review" | "result"`): choosing a file moves Upload →
Mapping; `goToReview()` calls `/api/import/preview` and, on success, advances to
Review; `doImport()` persists the reviewed rows and advances to Result. The
review slice lives in its own hook,
[`useImportReview`](../src/components/shared/useImportReview.ts), to stay under the
~500-line ceiling: it owns `reviewRows`, the per-row `setReviewRow` /
`removeReviewRow` edits, `loadReview()` (the preview fetch) and its `aiStatus`
(`idle | loading | ready | error`). `reviewRowsToEdited` projects the edited rows
into the `EditedImportRow`s the final import validates — the confirmed
`categoryId` is the (possibly overridden) suggestion. Groups follow the same steps
against their own endpoints (`target.endpoint` and `target.endpoint/preview`);
`doGroupImport` adds a stable `mutationId`, the payer and the revision. A failed
preview or import shows its message on the step the user is on (`error`) and keeps
the rows.

**The stepper UI.** `ImportStepper`
([`ImportStepper.tsx`](../src/components/shared/ImportStepper.tsx)) renders the
four-step progress indicator (Upload → Map → Review → Done) above both
flows, on **every** step including Upload so the path is visible from the start.
The steps are numbered circles in four equal columns joined by connector lines,
labels underneath, so it stays on one row at phone widths. Completed steps show
a check and fill their outgoing line; the active step is filled with a soft ring;
upcoming steps are outlined. The circle carries `step-indicator` so the cozy/
elegant "strip decorative icon tiles" rule doesn't clear the completed fill.
Every state uses theme tokens, so light and dark come for free. On mobile the
Export/Import toggle (`PortTabs fullWidth`) spans the column; on desktop it sits
in the page header. The Review step is
`ImportReviewPanel` ([`ImportReviewPanel.tsx`](../src/components/shared/ImportReviewPanel.tsx)):
a desktop **table** / mobile **card** list where each row's merchant, amount,
date, and category are editable (or the row removed). It uses the shared
`TransactionCategoryPicker` for the category and the `formatBudgetInput` /
`parseMoneyInput` money helpers for the amount (sign preserved; conversion stays
in `lib/format`, never `/100` in the component). AI-suggested and likely-duplicate
rows carry a small badge. Both Import screens reuse today's landing (Step 1) and
preset picker / custom mapper (Step 2); the Step-2 CTA is **Continue to review**
(`goToReview`). Preflight checks amounts after Flip signs, so the flip can correct
a wrong-way file that has a transaction type column.

The import summary reports `imported`, `excluded` (internal moves),
`uncategorized`, `accounts`, and `aiCategorized`.

## Reclassifying an existing backlog

For rows already imported (e.g. an early import that predates a classifier
improvement, or a CSV that arrived with no category/type data), re-run the
classification passes in place — no re-import:

```bash
npm run db:reclassify -- [--email <user>] [--exclude] [--ai]
```

- `--exclude` (default when no pass is named) — `excludeCardBillPayments`: flag
  existing card/bill payments as `exclude_from_budget`. Idempotent.
- `--ai` — `categorizeBacklog`: apply rules and usual choices, then Haiku, over the
  still-uncategorized expenses and write the resolved category onto every
  matching row.

Both live in [`src/lib/transactions/backlog.ts`](../src/lib/transactions/backlog.ts)
and reuse the same primitives as `runImport`, so a future in-app "categorize my
backlog" action can call them directly.

## Export

`GET /api/export?range=month|quarter|year|all` streams the signed-in user's
transactions as CSV (`Date, Merchant, Category, Transaction Type, Amount`;
amounts in signed dollars, so they round-trip back through the importer without
losing transaction behavior). Pure helpers live in
[`../src/lib/export.ts`](../src/lib/export.ts). The **Export** tab (shared
`ExportPanel`) sits next to Import under the same **Import & export** screen on
web (sidebar) and mobile (Settings → Import / export): pick a date range → see
the row count → download.

## Environment

- `ANTHROPIC_API_KEY` — **optional**. Enables layer 4 (AI categorization). Without
  it, imports still work; unmatched merchants just import uncategorized. Set it in
  `.env.local` for the script and in the Vercel project for in-app import.

## Shared group workspace

Groups reuse these mapping and review controls through an explicit
destination adapter, with group-only categories and payer selection. Personal
imports still use `/api/import`. Group requests use `/api/groups/[id]/import`
and the separate atomic household writer; see [group-import-export.md](group-import-export.md).
