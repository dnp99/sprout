"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { receiptEntryDraft } from "@/lib/import/receipt";
import { scanReceipt } from "@/lib/import/scan-receipt";

export type ReceiptEntry = ReturnType<typeof receiptEntryDraft>;
export type ReceiptScanStatus = "idle" | "scanning" | "filled" | "error";
export interface ReceiptScanControl {
  status: ReceiptScanStatus;
  error: string;
  scan: (file: File) => void;
  cancel: () => void;
  /** Back to idle; the form calls it when the user edits a filled field. */
  dismiss: () => void;
}

/** Owns one receipt scan for the Add sheet: request, cancel, and the status the
 * form uses to lock/shimmer the fields being filled. Only the latest scan may
 * fill the draft, and a cancelled or unmounted scan never fills anything. */
export function useReceiptScan(onScanned: (entry: ReceiptEntry) => void): ReceiptScanControl {
  const t = useTranslations("receipt");
  const [status, setStatus] = useState<ReceiptScanStatus>("idle");
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const fill = useRef(onScanned);
  useEffect(() => {
    fill.current = onScanned;
  });
  useEffect(() => () => controller.current?.abort(), []);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setStatus("idle");
    setError("");
  }, []);
  const scan = useCallback(
    (file: File) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setStatus("scanning");
      setError("");
      scanReceipt(file, { fileError: t("fileError"), failed: t("failed") }, current.signal).then(
        (draft) => {
          if (current.signal.aborted) return;
          fill.current(receiptEntryDraft(draft));
          setStatus("filled");
        },
        (e: unknown) => {
          if (current.signal.aborted) return;
          setError(e instanceof Error ? e.message : t("failed"));
          setStatus("error");
        },
      );
    },
    [t],
  );
  return useMemo(
    () => ({ status, error, scan, cancel, dismiss: cancel }),
    [status, error, scan, cancel],
  );
}
