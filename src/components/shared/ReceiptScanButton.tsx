"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ScanLine } from "lucide-react";
import { RECEIPT_IMAGE_TYPES, receiptEntryDraft } from "@/lib/import/receipt";
import { scanReceipt } from "@/lib/import/scan-receipt";

export type ReceiptEntry = ReturnType<typeof receiptEntryDraft>;

/** Mobile Add-sheet shortcut: photograph or pick a receipt and pre-fill one
 * transaction (merchant, total, date). Nothing is saved here; the user still
 * reviews the form and taps Save, so the normal validation applies. The input
 * has no `capture` attribute on purpose, so phones offer both the camera and
 * the photo library (screenshots of e-receipts are common). */
export function ReceiptScanButton({
  disabled = false,
  onScanned,
}: {
  disabled?: boolean;
  onScanned: (entry: ReceiptEntry) => void;
}) {
  const t = useTranslations("receipt");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filled, setFilled] = useState(false);

  async function scan(file: File | undefined) {
    if (!file) return;
    setError("");
    setFilled(false);
    setBusy(true);
    try {
      const draft = await scanReceipt(file, { fileError: t("fileError"), failed: t("failed") });
      onScanned(receiptEntryDraft(draft));
      setFilled(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    } finally {
      setBusy(false);
      // Allow re-scanning the same photo after a failure.
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="receipt-scan mb-3 grid gap-1.5" data-receipt-scan>
      <input
        ref={input}
        id={inputId}
        type="file"
        accept={RECEIPT_IMAGE_TYPES.join(",")}
        className="peer sr-only"
        disabled={disabled || busy}
        onChange={(event) => void scan(event.target.files?.[0])}
      />
      <label
        htmlFor={inputId}
        aria-disabled={disabled || busy}
        className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-label font-semibold text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-primary/60 ${
          disabled || busy ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <ScanLine size={16} strokeWidth={2} aria-hidden="true" />
        {busy ? t("scanning") : t("scanButton")}
      </label>
      <p role="status" aria-live="polite" className="text-meta text-muted">
        {filled ? t("scanFilled") : t("scanPrivacy")}
      </p>
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
