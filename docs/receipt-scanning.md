# Receipt image import

Import & export includes receipt scanning on desktop and mobile, in both visual themes: it is the **Receipt photo** source in the upload card's CSV file | Receipt photo switch, with the same drop zone as CSV plus an Enter items manually option. A reviewed receipt becomes a CSV and continues through the normal Map → Review → Done steps. JPEG, PNG and WebP images up to 5 MB are accepted. The authenticated `/api/import/receipt` endpoint uses the existing server-side Anthropic integration (`ANTHROPIC_API_KEY`, Claude Haiku). Without that configuration it returns an explicit unavailable message; CSV import remains available. Images are sent to that provider for extraction and are not persisted by this endpoint.

Extraction is read-only. Merchant, date, purchased lines and integer-cent amounts become an editable local draft. Receipt totals are reconciliation metadata, never duplicate expense lines. Taxes/tips can be separate lines; quantity and discounts should be reflected in final line amounts. Unreadable receipts fail explicitly. Missing dates must be entered manually. Recognition can make mistakes: the UI displays line sum and receipt total, highlights discrepancies and requires an explicit review acknowledgement. Currency is not converted; users must check it matches their account.

After correction, **Review import** converts the draft to the existing Sprout CSV format. Existing import preview, category mapping, duplicate handling and final confirmation still apply before any ledger write. Each purchased line becomes its own expense with merchant and item description; the image is not attached to saved transactions. The shared workspace sends the reviewed CSV to its selected Personal or Group destination. Group import requires a payer choice and the same final group confirmation; extraction itself remains read-only.

## Scan receipt in the mobile Add sheet

On phones (below the `lg` breakpoint), the Add transaction sheet
(`NewTransactionDialog`) shows a **Scan receipt** button above the form, for both
Personal and Group destinations. It opens the phone's photo picker (camera or
library; no `capture` attribute, so e-receipt screenshots work too), sends the
image to the same `/api/import/receipt` endpoint, and pre-fills **one** expense:

- **Merchant** from the receipt.
- **Amount** from the printed total; if no total was readable, the sum of the
  lines (`receiptEntryDraft()` in `src/lib/import/receipt.ts`). Never both.
- **Date** from the receipt when readable; otherwise the form keeps its date.
- The mode switches to **Expense**.

Nothing is saved by the scan. The user still picks a category (and, in a Group,
the payer and split) and taps Save, so the normal validation and Group
confirmation apply. Desktop keeps itemised receipt import under Import & export.

Both entry points share `scanReceipt()` (`src/lib/import/scan-receipt.ts`) for
the client-side type/size check and the request, and the route uses the same
`isReceiptImage()` limits, so the client and server limits can't drift apart.
`ReceiptScanButton` is the presentational piece used by the Add sheet.
