# Plans

This folder holds design and implementation **plans** for Sprout — roadmap notes,
feature designs, and step-by-step build plans for upcoming work.

## Conventions

- One file per plan: `NNN-short-title.md` (e.g. `001-neon-integration.md`), or a
  dated file like `2026-07-connect-neon.md`. Numbering keeps them ordered.
- A plan captures **what** we're building and **why**, the approach, and open
  questions — written before or alongside the work.
- Move finished plans to `plans/completed/` rather than deleting them, so the
  history of decisions stays available. Update this index and any links in the
  same commit. Only plans with work left to build or verify stay in this folder.

Reference material that describes how the system _is_ (not what we plan to do)
lives in [`../docs/`](../docs/) instead.

## Active

- [`040-bank-sync-plaid.md`](040-bank-sync-plaid.md) — optional bank sync for the
  Personal ledger: a private beta on Plaid's Trial plan, then a public launch.
  Steps 1 to 5 (foundation, connect and disconnect, syncing, duplicates, reconnect) built.
  Standing doc: [`../docs/bank-sync.md`](../docs/bank-sync.md).
  **Remaining:** step 6 of the beta, then the public launch.
- [`041-bank-sync-landing-page.md`](041-bank-sync-landing-page.md) — draft landing page
  wording for when bank sync opens to everyone.
- [`044-budget-months-and-desktop.md`](044-budget-months-and-desktop.md) — Personal budgets by month and
  desktop budget columns (built, not released), then ⌘K search, a transaction side panel and the
  Overview budget card.
- [`043-parent-budgets.md`](043-parent-budgets.md) — a parent category's budget covers
  its subcategories, so overspending shows. All steps built.
  **Remaining:** release, then move to `completed/`.
- [`042-accounts-page.md`](042-accounts-page.md) — a page for connected bank
  accounts with balances, a Home card on phones, and an icon-only bottom bar.
  Steps 1 to 3 (the bottom bar, the page and balances) built. **Remaining:** the
  Home card.
- [`039-smarter-category-rules.md`](039-smarter-category-rules.md) — keep only
  rules people make, and learn everything else from their transactions.
  Steps 1 to 4 built. Standing doc:
  [`../docs/category-rules.md`](../docs/category-rules.md).
  **Remaining:** decide on longer names (step 5).
- [`015-account-security-and-deletion.md`](015-account-security-and-deletion.md)
  — password change, device sign-out, account deletion and wrong-password
  limits shipped.
  **Remaining:** Slice 4, optional two-factor sign-in (needs a migration).

## Completed

Finished plans live in [`completed/`](completed/):

- [`035-custom-transaction-split.md`](completed/035-custom-transaction-split.md)
  — a one-off split (percent, amount or shares) on a single group expense.
  Standing doc: [`../docs/split-and-settle.md`](../docs/split-and-settle.md).
- [`overview-independent-columns.md`](completed/overview-independent-columns.md),
  following [`overview-dashboard-redesign.md`](completed/overview-dashboard-redesign.md)
  — shared Overview cards with independently stacked columns. Standing doc:
  [`../docs/overview-dashboard.md`](../docs/overview-dashboard.md).
- [`transactions-category-rail.md`](completed/transactions-category-rail.md) —
  shared category filter rail and mobile sheet. Standing doc:
  [`../docs/transactions-category-rail.md`](../docs/transactions-category-rail.md).
- [`037-align-personal-transaction-modal.md`](completed/037-align-personal-transaction-modal.md)
  — one transaction modal for Personal and Group, Add and Edit. Standing doc:
  [`../docs/shared-transaction-entry.md`](../docs/shared-transaction-entry.md).
- [`034-import-review-stepper.md`](completed/034-import-review-stepper.md) — the
  four-step import with an editable Review step, for Personal and groups. Standing
  docs: [`../docs/csv-import.md`](../docs/csv-import.md),
  [`../docs/group-import-export.md`](../docs/group-import-export.md).
- [`036-group-share-to-personal.md`](completed/036-group-share-to-personal.md)
  — shipped: a member's own share of group expenses lands in their Personal
  ledger per their Group Settings. See `docs/group-share-to-personal.md`.
- [`038-compact-filter-chips.md`](completed/038-compact-filter-chips.md)
  — compact filter chips, one chip per fully selected parent category, and one
  filter state shared by phone and desktop. Shipped 2026-12-15.
- [`033-group-trends-redesign.md`](completed/033-group-trends-redesign.md) — one
  responsive Group report. Standing doc: [`../docs/group-trends.md`](../docs/group-trends.md).
- [`032-split-settle-investigation.md`](completed/032-split-settle-investigation.md)
  — Split & settle workspace: balance-first settlement, member shares on record
  rows, repayment flows. Standing doc: [`../docs/split-and-settle.md`](../docs/split-and-settle.md).
- [`031-mobile-pwa-polish.md`](completed/031-mobile-pwa-polish.md) — bounded mobile
  scrolling, history-aware Back and keyboard geometry. Standing doc:
  [`../docs/mobile-pwa-experience.md`](../docs/mobile-pwa-experience.md).
- [`030-mobile-transaction-sheet.md`](completed/030-mobile-transaction-sheet.md)
  — full-viewport mobile entry with header Save and compact native inputs.
- [`029-settings-investigation-plan.md`](completed/029-settings-investigation-plan.md)
  — shared desktop section navigation, mobile settings index, focused ledger
  workspaces. Standing doc: [`../docs/settings-layout.md`](../docs/settings-layout.md).
- [`028-unified-selection-and-navigation.md`](completed/028-unified-selection-and-navigation.md)
  — one visual foundation for Tabs, SegmentedControl and Navigation, including
  Personal/Groups.
- [`027-category-and-context-followups.md`](completed/027-category-and-context-followups.md)
  — superseded: the space switcher now names the current group beside the title.
- [`026-category-editing-and-confirmation.md`](completed/026-category-editing-and-confirmation.md)
  — focused category editor and organizer shared by both ledgers. Standing doc:
  [`../docs/category-management.md`](../docs/category-management.md).
- [`025-split-category-rules.md`](completed/025-split-category-rules.md) — group
  split percentages per category. Standing doc:
  [`../docs/split-and-settle.md`](../docs/split-and-settle.md).
- [`024-themed-menus-and-everyday-calendar.md`](completed/024-themed-menus-and-everyday-calendar.md)
  — themed selectors and the everyday calendar. Standing doc:
  [`../docs/menus-and-calendar.md`](../docs/menus-and-calendar.md).
- [`023-together-fusion.md`](completed/023-together-fusion.md) — **discarded**
  2026-12-19. Parts shipped through later plans; the rest, including offline use,
  is not planned.
- [`022-groups.md`](completed/022-groups.md) — separate household ledgers with
  budgets, invitations, splits and repayments. Standing doc:
  [`../docs/groups.md`](../docs/groups.md).
- [`021-reimbursements.md`](completed/021-reimbursements.md) — incoming
  repayments offset an expense category without inflating income.
- [`020-business-activity-reporting.md`](completed/020-business-activity-reporting.md)
  — business assignment on income and expenses with period reporting. Standing
  doc: [`../docs/business-activity.md`](../docs/business-activity.md).
- [`019-income-sources.md`](completed/019-income-sources.md) — first-class
  income sources, separate from expense budgets.
- [`014-import-presets-acquisition-wedge.md`](completed/014-import-presets-acquisition-wedge.md) —
  fixture-backed Monarch, YNAB, Goodbudget, and legacy Mint transaction-history
  presets on a hardened parser/preflight (comma/tab + BOM, per-preset decimal
  notation, strict dates, `signedByType`) and a typed, server-authoritative
  registry with scored detection. **Shipped the import engine (Slices 1–6);
  deferred the Slice 6 telemetry + the Slice 7 acquisition landing** — see the
  status note at the top of the plan. Standing doc:
  [`../docs/csv-import.md`](../docs/csv-import.md).
- [`017-categorization-rules-and-saved-views.md`](completed/017-categorization-rules-and-saved-views.md)
  — merchant categorization rules, advanced filters and saved views. Completed
  2026-08-14.
- [`016-installable-online-first-pwa.md`](completed/016-installable-online-first-pwa.md)
  — installable online-only app for both ledgers. Standing doc: [`../docs/pwa.md`](../docs/pwa.md).
- [`013-internationalization.md`](completed/013-internationalization.md) — locale
  system (next-intl, English + fr-CA beta): cookie-preference language setting,
  route-group split, locale-aware money/date formatting + parser, message
  catalogs with a drift CI check, and the full app string sweep. Standing doc:
  [`../docs/i18n.md`](../docs/i18n.md).

- [`010-recurring-monthly-status-view.md`](completed/010-recurring-monthly-status-view.md) —
  monthly Bills/Recurring status with list and calendar modes, exact
  transaction links, and manual completion for unmatched occurrences.

- [`001-sprout-final-mobile-web.md`](completed/001-sprout-final-mobile-web.md) —
  mobile app + web companion.
- [`002-csv-import-pipeline.md`](completed/002-csv-import-pipeline.md) — generic
  CSV import (mapping, dedupe, budget exclusion, AI categorization).
- [`003-auth.md`](completed/003-auth.md) — multi-user authentication.
- [`004-inline-categorize-and-ai-backlog.md`](completed/004-inline-categorize-and-ai-backlog.md)
  — inline category assignment, apply-to-merchant, + a one-click AI pass over
  uncategorized transactions.
- [`005-goals-and-bills.md`](completed/005-goals-and-bills.md) — real Goals &
  Recurring/Bills data with full create/edit/delete UI.
- [`006-cadences-and-roundups.md`](completed/006-cadences-and-roundups.md) —
  weekly/yearly recurring cadences + on-demand goal round-up sweep.
- [`007-signup-and-onboarding-ux.md`](completed/007-signup-and-onboarding-ux.md) —
  auth gate collapsed to email+password, an envelope budget model, a first-run
  Home activation checklist + empty states, and a privacy-first analytics funnel.
- [`008-external-capture-api-and-channels.md`](completed/008-external-capture-api-and-channels.md) —
  authenticated ingest API + Siri Shortcut & WhatsApp channels (regex + Haiku NL
  parse, classify, idempotency, CSV reconciliation, write-first + undo). Standing
  doc: [`../docs/capture-api.md`](../docs/capture-api.md).
- [`009-legal-pages-and-footer-trust.md`](completed/009-legal-pages-and-footer-trust.md) —
  real footer legal pages (Privacy, Terms, Security Overview, Data & Deletion) on
  a shared editorial reading layout, with honest v1 copy in a typed content model.
- [`011-budget-tracking-redesign.md`](completed/011-budget-tracking-redesign.md) —
  Budget redesigned into a month-aware tracking screen with fixed/flexible
  groups, planned/spent/left rows, and shared web/mobile derivation.
- [`012-cash-flow-redesign.md`](completed/012-cash-flow-redesign.md) —
  Trends evolved into a cash-flow view (income vs. expenses vs. net + savings
  rate) with bar/line + pace projection, Category/Merchant/Group breakdowns, and
  CSV export, all derived from transactions. Standing doc:
  [`../docs/trends-reports.md`](../docs/trends-reports.md).
