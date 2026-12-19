# Import review stepper + editable rows

**Status:** Completed 2026-12-19. Standing docs:
[`docs/csv-import.md`](../../docs/csv-import.md) and
[`docs/group-import-export.md`](../../docs/group-import-export.md).

Scope: the CSV import flow on desktop (`src/components/web/views/Import.tsx`) and
mobile (`src/components/mobile/screens/Import.tsx`), the shared hook
(`src/components/shared/useImport.ts`), the import library (`src/lib/import/`),
and the import API (`src/app/api/import/route.ts`). Receipt scan, the preset
registry, dedupe/reconcile semantics and money-as-cents remain the reference
contracts. Group import (`/api/groups/[id]/import`) reaches parity in a later
slice; personal lands first.

## Goal

Turn the one-page, read-only import into a guided four-step stepper where the
user reviews and edits each mapped row before anything is written:

1. **Upload** — dropzone, Scan a receipt, template download (today's landing).
2. **Mapping** — preset detection / custom column mapping / Flip signs, with the
   "N of N rows ready" validation summary.
3. **Review & edit** — the full row list, each row editable (merchant, amount,
   category, date) or removable. AI categorization runs automatically on entering
   this step and pre-fills suggestions (AI-badged) for the user to accept or
   override.
4. **Import & result** — confirm, persist, and show the import summary.

## Why this is more than UI

Today the client sends only `{ csv, preset|mapping, aiCategorize }`; the server
(`runImport`) re-derives every row from the CSV, resolves categories (static map
→ merchant rules → AI), reconciles against WhatsApp/Siri captures, and persists
in one shot. The preview is a pure client-side projection and is never sent back.

Editing rows and reviewing AI choices before import means the server can no
longer re-derive from the CSV at persist time. The client must send the **edited
rows**, and AI must run in a **separate pre-import step**. The stepper is the
wrapper around that contract change.

## Design decisions (agreed)

- Full four-step stepper (not an enhanced single page).
- AI categorization runs automatically when the Review step opens.
- Per-row editing is "Extended": merchant, amount, category, date, and delete.

## Slices

1. **Backend split + dry-run categorize.** ✅ **Done.** Split `runImport` into
   `deriveResolvedRows(csv, mapping, categoryMap, opts)` (parse → `buildImportRows`
   → category layers 1–2, optional AI layer 3; no writes; reused by the
   `db:import` script) and `persistResolvedRows(userId, rows)` (recompute
   `externalId` from final values → reconcile → persist → save merchant rules).
   Add `POST /api/import/preview` returning review rows
   (`clientId, merchant, amountCents, occurredAt, kind, excludeFromBudget,
sourceCategory, suggestedCategoryId, categorySource, duplicate/reconciles`),
   running auto-AI on still-uncategorized merchants, cached per mapping signature.
   Tests for derive/persist, `externalId` recompute, and AI caching.

2. **Final import accepts edited rows.** ✅ **Done.** Change `POST /api/import` to take the
   reviewed rows instead of CSV and `persistResolvedRows` them. New trust
   boundary → hard validation: each `categoryId` belongs to the user, integer-cent
   amounts within bounds, valid ISO dates, merchant and row-count caps. Merchant
   rules are saved from the user's **confirmed** categories so edits teach future
   imports. Tests for validation and persistence of edited rows.

3. **Hook + stepper state.** ✅ **Done.** Refactor `useImport` (split a `useImportReview` out
   to stay under the ~500-line ceiling): add `step`, `reviewRows` with
   `setReviewRow` / `removeReviewRow`, `loadReview()` (calls the preview endpoint,
   holds `aiStatus`), and make `doImport()` send `reviewRows`.

4. **Stepper UI (web + mobile).** ✅ **Done.** A shared `ImportStepper` shell; Steps 1–2 reuse
   today's landing, preset picker and custom mapper. Step 3 is an editable row
   list — a table on desktop, a card list on mobile — using the shared category
   picker and `formatMoney` (never `/100` in a component). Step 4 confirms and
   shows the summary.

5. **i18n, docs, verification.** ✅ **Done.** Stepper + review keys land in all
   four locales (en-CA, fr-CA, zh-Hans, zh-Hant), catalogs in sync. `docs/csv-import.md`
   documents the stepper UI (now covering the centered arrow stepper, per-step
   visibility, and the full-width mobile toggle); the mobile Import/nav behavior
   (routes highlight Transactions) is already recorded in
   `account-and-ledger-navigation.md`. Verified live with `activity.csv`: the
   desktop review table and stepper render correctly in French (localized headers,
   `−64,20 $` money format, AI badges) and across light/dark via theme tokens.

6. **Group import parity.** ✅ **Done.** Mirror the preview + resolved-row import
   and the stepper for `/api/groups/[id]/import`. One deliberate difference from
   Personal: a row keeps its original file identity through Review, so edited rows
   are still recognized when an overlapping statement is imported later.

Each slice is committed on `develop` after its checks (`npm run lint`,
`npm run test`, `npm run build`). No remote push is part of this task. Upcoming
work belongs here; delivered behavior is recorded in `docs/csv-import.md`.

## Risks / notes

- Large, multi-session feature touching the API contract, the shared hook, and
  both UIs. Slice 1 stabilizes the contract before any UI work.
- Amex / Flip signs, dedupe and reconciliation continue to work; amounts become
  final signed cents the user can also hand-correct in Review.
- Auto-AI spends on every import that reaches Review; mitigated by categorizing
  only leftover merchants and caching per mapping signature.
