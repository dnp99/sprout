# Receipt image import

Import & export includes receipt scanning on desktop and mobile, in both visual themes: it is the **Receipt photo** source in the upload card's CSV file | Receipt photo switch, with the same drop zone as CSV plus an Enter items manually option. A reviewed receipt becomes a CSV and continues through the normal Map → Review → Done steps. JPEG, PNG and WebP images up to 5 MB are accepted. The authenticated `/api/import/receipt` endpoint uses the existing server-side Anthropic integration (`ANTHROPIC_API_KEY`, Claude Haiku). Without that configuration it returns an explicit unavailable message; CSV import remains available. Images are sent to that provider for extraction and are not persisted by this endpoint.

Extraction is read-only. Merchant, date, purchased lines and integer-cent amounts become an editable local draft. Receipt totals are reconciliation metadata, never duplicate expense lines. Taxes/tips can be separate lines; quantity and discounts should be reflected in final line amounts. Unreadable receipts fail explicitly. Missing dates must be entered manually. Recognition can make mistakes: the UI displays line sum and receipt total, highlights discrepancies and requires an explicit review acknowledgement. Currency is not converted; users must check it matches their account.

After correction, **Review import** converts the draft to the existing Sprout CSV format. Existing import preview, category mapping, duplicate handling and final confirmation still apply before any ledger write. Each purchased line becomes its own expense with merchant and item description; the image is not attached to saved transactions. The shared workspace sends the reviewed CSV to its selected Personal or Group destination. Group import requires a payer choice and the same final group confirmation; extraction itself remains read-only.

## Scan receipt in the mobile Add sheet

On phones (below the `lg` breakpoint), the Add transaction sheet
(`NewTransactionDialog`) shows a compact **Scan** action in the Amount row, just
before **Calculator**, for both Personal and Group destinations. It takes no
extra space when idle. It opens the phone's photo picker (camera or library; no
`capture` attribute, so e-receipt screenshots work too), sends the image to the
same `/api/import/receipt` endpoint, and pre-fills **one** expense:

- **Merchant** from the receipt.
- **Amount** from the printed total; if no total was readable, the sum of the
  lines (`receiptEntryDraft()` in `src/lib/import/receipt.ts`). Never both.
- **Date** from the receipt when readable; otherwise the form keeps its date.
- The mode switches to **Expense**.

### States

| State | Scan action | Amount, Merchant, Date | Line under Amount |
| --- | --- | --- | --- |
| Idle | "Scan" | normal | none |
| Scanning | spinner + **Cancel** | locked (`inert`, `aria-busy`) with a shimmer | "Reading receipt… The photo isn't saved." |
| Filled | "Scan" | brief primary ring | "Filled from your receipt. Check before saving." |
| Error | "Scan" | unchanged | the error, in danger colour |

Category, type and More details stay usable while scanning, so the user can pick
a category in the meantime. Save is disabled until the scan ends; closing the
sheet is allowed and aborts the request. Cancel aborts the request, and a
cancelled or replaced scan never fills the form. Editing any of the three fields
clears the filled/error line. Motion (shimmer, ring, spinner) stops under
`prefers-reduced-motion`.

Nothing is saved by the scan. The user still picks a category (and, in a Group,
the payer and split) and taps Save, so the normal validation and Group
confirmation apply. Desktop keeps itemised receipt import under Import & export.

### Code

- `useReceiptScan()` (`src/hooks/useReceiptScan.ts`) owns the request, its
  AbortController and the status. The Add sheet provides it through
  `ReceiptScanContext` on phones only.
- `ReceiptScan.tsx` holds the context, the `ReceiptScanAction` (Scan / spinner +
  Cancel), the `ReceiptScanStatusLine`, and `useReceiptScanFields()`, which the
  shared `TransactionEntryFields` layout uses to lock, shimmer and highlight the
  fields. Because both ledgers render that one layout, Personal and Group stay
  identical without extra props. `AmountCalculator` takes an `actions` slot for
  the Scan action. Styles live in `src/app/transaction-dialog.css`.
- Both entry points share `scanReceipt()` (`src/lib/import/scan-receipt.ts`) for
  the client-side type/size check and the request, and the route uses the same
  `isReceiptImage()` limits, so client and server limits can't drift apart.
