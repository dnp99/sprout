"use client";

import { createContext, useContext, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { ScanLine, X } from "lucide-react";
import { entryIconClass } from "./AmountCalculator";
import { RECEIPT_IMAGE_TYPES } from "@/lib/import/receipt";
import type { ReceiptScanControl } from "@/hooks/useReceiptScan";

/** Provided by the Add sheet on phones only. The shared entry layout reads it,
 * so Personal and Group get the same Scan action without extra props. */
export const ReceiptScanContext = createContext<ReceiptScanControl | null>(null);

/** Compact "Scan" action beside Calculator. While scanning it becomes a spinner
 * with Cancel. The file input has no `capture` attribute on purpose, so phones
 * offer both the camera and the photo library (e-receipt screenshots). */
export function ReceiptScanAction({
  scan,
  iconOnly = false,
}: {
  scan: ReceiptScanControl;
  iconOnly?: boolean;
}) {
  const t = useTranslations("receipt");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  if (scan.status === "scanning")
    return (
      <span className="inline-flex min-h-11 items-center gap-2 font-semibold text-muted">
        <span
          aria-hidden="true"
          className="receipt-scan-spinner size-4 rounded-full border-2 border-edge border-t-primary"
        />
        <button
          type="button"
          onClick={scan.cancel}
          className="inline-flex min-h-11 items-center gap-1 text-ink"
        >
          <X size={15} strokeWidth={2} aria-hidden="true" />
          {t("scanCancel")}
        </button>
      </span>
    );
  return (
    <>
      <input
        ref={input}
        id={inputId}
        type="file"
        accept={RECEIPT_IMAGE_TYPES.join(",")}
        className="peer sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Reset so picking the same photo again still fires a change.
          event.target.value = "";
          if (file) scan.scan(file);
        }}
      />
      <label
        htmlFor={inputId}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[8px] font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-primary/60 ${iconOnly ? entryIconClass : ""}`}
      >
        <ScanLine size={iconOnly ? 20 : 17} strokeWidth={2} aria-hidden="true" />
        <span className={iconOnly ? "sr-only" : undefined}>{t("scanButton")}</span>
      </label>
    </>
  );
}

/** One line under the amount: privacy note while reading, a check-your-draft
 * cue once filled, or the error. Nothing at all when idle. */
export function ReceiptScanStatusLine({ scan }: { scan: ReceiptScanControl }) {
  const t = useTranslations("receipt");
  return (
    <p
      role={scan.status === "error" ? "alert" : "status"}
      aria-live="polite"
      className={`receipt-scan-status text-meta ${scan.status === "error" ? "text-danger" : "text-muted"} ${scan.status === "idle" ? "sr-only" : ""}`}
    >
      {scan.status === "scanning"
        ? t("scanReading")
        : scan.status === "filled"
          ? t("scanFilled")
          : scan.status === "error"
            ? scan.error
            : ""}
    </p>
  );
}

/** Wiring for the shared entry layout. While a scan reads, the three fields it
 * fills (amount, merchant, date) are locked and shimmer; once filled they
 * briefly highlight, and any edit to them clears the status line. */
export function useReceiptScanFields(mobile: boolean) {
  const provided = useContext(ReceiptScanContext);
  const scan = mobile ? provided : null;
  const scanPending = scan?.status === "scanning";
  const scanField = {
    inert: scanPending || undefined,
    "aria-busy": scanPending || undefined,
    "data-receipt-pending": scanPending || undefined,
    "data-receipt-filled": scan?.status === "filled" || undefined,
  };
  const clearScanStatus = () => {
    if (scan && (scan.status === "filled" || scan.status === "error")) scan.dismiss();
  };
  return { scan, scanPending, scanField, clearScanStatus };
}
