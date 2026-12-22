# Group import and export

The group rail includes **Import / export** at `/groups/[id]/import`. Mobile
exposes the same entry in the top navigation without adding another bottom tab.
The responsive workspace reuses Personal's CSV presets/manual column mapping,
preflight, complete-row preview, receipt extraction, editable Review step,
completion state and export range picker. Personal imports keep their endpoint
and existing behavior. `useImport` accepts a destination adapter; `ExportPanel`
accepts an authorized group data source instead of counting private transactions.

## Selecting a payer

The current member is the initial payer. Choose any active member, or Shared
funds; this choice applies to the entire uploaded file, including income's
recipient. The importing member remains the author. Payer columns in an input
CSV never override that explicit choice. Import separate files for different
payers. The Review step repeats the group and payer above the rows, and the payer
is locked there because it decides which rows are already imported. Go back to
the Map step to change it; continuing prepares the review again.

## Review before saving

Groups use the same four steps as Personal: Upload, Map, Review, Done. **Continue
to review** runs `POST /api/groups/[id]/import/preview`, which writes nothing and
returns each eligible row with its suggested category, where the suggestion came
from, and whether it was already imported for that payer. Members can correct the
merchant, amount, date and category, or remove a row, then import. Income shows
"Income" instead of a category picker, because group income has no expense
category. Desktop shows a table and phones a list, both from the shared
`ImportReviewPanel`.

Editing a category in Review affects only that row. It does not create a shared
merchant rule, since rules apply to every member and are managed explicitly. The
saved category does count towards what the group usually chooses for that merchant
([category-rules.md](category-rules.md)).

Imports create original records only. No percentages or balance checkbox are
required; importing does not calculate shares or debt. Member-paid expenses can
be selected later in Split & Settle, where the current child/parent/group rules
apply. Shared funds and income create no settlement obligations. Invalid split
preferences do not block recording or importing originals.

## Supported records and categories

Files support up to 5,000 data rows and 8 MB of CSV. Server-authoritative presets
and bounded custom mappings share `src/lib/import/request.ts` with Personal.
Preflight and save use the same group eligibility helper. Invalid dates,
zero/out-of-range amounts, oversized descriptions/notes and unsupported kinds
are skipped with counts and row reasons on the Map step. A file with no eligible
rows cannot continue. **Flip signs** applies to presets and custom mappings, and
rows are checked after the flip.

Only expenses and income are imported. Transfers and card payments are not
household spending. Reimbursements require their original group expense, so
they are skipped instead of becoming unlinked refunds or income. Add merchant
refunds through the existing linked-refund form and member payments through
Split & settle. Check bank credits' mapped transaction types during review.

Category resolution first matches active group category names, then preset
category mappings, then shared group merchant rules, then what the group usually chooses. Optional AI receives only group category names and unmatched
merchants; it never reads personal rules or history, and creates no rules. No personal
transactions, bank accounts, income sources or capture reconciliation are used.
Unmatched categories remain unassigned. Income-source columns do not create
group income labels; the group mapper omits that personal-only field.

## Atomic saves and duplicate handling

Both endpoints check session and same-origin requests and bound the actual
request stream. The preview ([`import-review.ts`](../src/lib/groups/import-review.ts))
validates CSV/mapping/options, checks membership, archive state and payer, then
runs optional AI outside any lock. Results are cached for 10 minutes per member,
file, mapping, payer and group revision, so reopening Review does not pay for AI
again, and any change to the group produces a fresh preview. Access is checked
before the cache is read. Rows already imported are not sent to AI.

`POST /api/groups/[id]/import` ([`import.ts`](../src/lib/groups/import.ts)) takes
the reviewed rows, not the CSV. They have been through the client, so every row is
validated again: expense or income only with a matching sign, integer cents within
the storage range, a real calendar date, description and note limits, and an
active category of this group. One bad row rejects the request and names the row.
Everything runs in one transaction that checks membership, revision, archive and
active payer under the normal user-before-group lock order.

Entries, an import activity event, the mutation receipt and
revision update commit atomically. Batches do not partially save. Mutation IDs
make network retries safe; changing a payload under the same key fails. A stale
group returns 409, refreshes its data and retains the draft for explicit review.
The shared workspace disables controls during saving; navigation and unload
guards cover in-flight imports. Unmounted workspaces do not refresh another
group or personal state after a late response.

Deterministic entry UUIDs include group, selected payer and the shared pipeline's
source row fingerprint (date, merchant, signed cents, account and occurrence).
Overlapping statements imported by another member for that same payer skip
existing rows, including edited/voided rows. They never overwrite corrections.
Repeated identical purchases within one file have separate occurrence IDs.
The fingerprint comes from the file and travels through Review unchanged
(`sourceId`), so correcting a merchant, amount or date there does not make the
same statement row look new next time. This differs from Personal, which
recomputes it from the edited values. A row removed in Review is not remembered,
so it is offered again if the file is imported again.
Selecting another payer or changing source account identity defines different
records, so reuse the same payer/source for repeated statements. Manual entries
are not automatically matched. No new database columns or migrations are needed.

## Export

The common range controls offer this month, 90 days, this year and all time.
The count uses the complete authorized reporting ledger rather than a visible
page. `GET /api/groups/[id]/export?format=transactions&range=all` exports posted
transactions as a Sprout-template CSV with signed decimal amounts and extra
payer, author and notes columns. Refunds are labelled Reimbursement and therefore
require manual linking when imported again. Payer selection still applies to
the whole import; an export is not a full state-restoration format.

**Download full group audit CSV** retains the existing full export of entries,
voids, saved shares, repayments and reversal metadata. The endpoint defaults to
`format=audit&range=all` for existing links; range filtering is available for both
formats. Exports enforce active membership, protect text cells against spreadsheet
formulas, and never include invitation secrets or private personal records.
Archived groups can export but cannot import.

## Verification

Pure tests cover eligibility parity, duplicate fingerprints, mapping validation,
reviewed-row validation and CSV escaping. `node scripts/test-groups-db.mjs` also runs the group import
integration suite in its harness-owned temporary database, covering attribution,
shares/balances, retries, duplicate preservation, custom splits, shared funds,
foreign/removed members, archive/revision guards, concurrency and export isolation.

### Category split resolution

CSV and receipt imports resolve each record's category after mapping/optional
AI. Allocation is deferred to explicit [Split & Settle](split-and-settle.md),
which persists separate calculation snapshots without changing the originals.

Transactions also links directly to this import workspace and can export only
its selected records. Cross-group copying preserves the originals, uses an
explicit destination payer and creates uncalculated destination records; see
[group-bulk-actions.md](group-bulk-actions.md).

Group category exports use Parent / Child paths. Imports accept both paths and
unique short names. The later Split calculation resolves child, parent, then group rules.
See [group-category-hierarchy.md](group-category-hierarchy.md).
