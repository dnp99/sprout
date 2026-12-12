"use client";

import { useState, type ReactNode } from "react";
import { FileSpreadsheet, ScanText } from "lucide-react";
import { useTranslations } from "next-intl";
import { SelectionControl } from "@/components/ui/SelectionControl";
import { ReceiptImport } from "./ReceiptImport";

export type ImportSource = "csv" | "receipt";

/** The upload step's single card. A receipt photo is just another way into
 * the same preview → review flow as a CSV (it becomes a CSV on hand-off), so
 * the two sources share one card behind a switch instead of stacking two
 * workflows on the page. `csv` is the caller's CSV drop zone. */
export function ImportSourceCard({
  csv,
  onFile,
  receiptEnabled = true,
  compact = false,
}: {
  csv: ReactNode;
  onFile: (file: File | undefined) => void | Promise<void>;
  receiptEnabled?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("importer");
  const [source, setSource] = useState<ImportSource>("csv");
  const active = receiptEnabled ? source : "csv";
  return (
    <div className={`rounded-[18px] border border-edge bg-card ${compact ? "p-4" : "p-5"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {receiptEnabled ? (
          <SelectionControl
            label={t("sourceLabel")}
            value={active}
            onChange={setSource}
            shape="rounded"
            size="compact"
            appearance="quiet"
            className={compact ? "choice-track--block" : ""}
            options={[
              {
                value: "csv",
                icon: <FileSpreadsheet size={14} strokeWidth={2} />,
                label: t("sourceCsv"),
              },
              {
                value: "receipt",
                icon: <ScanText size={14} strokeWidth={2} />,
                label: t("sourceReceipt"),
              },
            ]}
          />
        ) : (
          <span className="rounded-full bg-primary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[.05em] text-primary-dark">
            {t("csvImport")}
          </span>
        )}
        {!compact && (
          <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-subtle">
            {active === "csv" ? t("anyBank") : t("receiptFormats")}
          </span>
        )}
      </div>
      <div className="mt-4">{active === "csv" ? csv : <ReceiptImport onFile={onFile} />}</div>
    </div>
  );
}
