"use client";

import { useMemo, useState } from "react";
import { ExportHighlights } from "./ImportHighlights";
import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { EXPORT_RANGES, type ExportRange, exportRangeStart } from "@/lib/export";
import { useStore } from "@/state/store";

/** Catalog keys for the lib-defined export ranges (labels localize in the UI;
 *  the lib keeps its stable English labels for non-UI callers). */
const RANGE_KEYS: Record<ExportRange, "rangeMonth" | "rangeQuarter" | "rangeYear" | "rangeAll"> = {
  month: "rangeMonth",
  quarter: "rangeQuarter",
  year: "rangeYear",
  all: "rangeAll",
};

/** CSV export UI (shared by web + mobile): pick a date range, preview the row
 *  count, and download. The download hits GET /api/export for the full set; the
 *  preview count is from the loaded store. */
export interface ExportSource {
  transactions: { occurredAt: string }[];
  endpoint: string;
  filename: string;
  description?: string;
  footer?: React.ReactNode;
}
export function ExportPanel({ source }: { source?: ExportSource } = {}) {
  const transactions = useStore((s) => s.transactions);
  const t = useTranslations("importer");
  const [range, setRange] = useState<ExportRange>("month");

  const count = useMemo(() => {
    const start = exportRangeStart(range);
    const rows = source?.transactions ?? transactions;
    if (!start) return rows.length;
    return rows.filter((t) => new Date(t.occurredAt) >= start).length;
  }, [transactions, range, source?.transactions]);

  function download() {
    const a = document.createElement("a");
    a.href = `${source?.endpoint ?? "/api/export"}${source?.endpoint.includes("?") ? "&" : "?"}range=${range}`;
    a.download = `${source?.filename ?? "sprout-transactions"}-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-edge bg-card p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">
              {t("exportSettings")}
            </div>
            <div className="mt-1 text-[18px] font-bold tracking-[-.02em] text-ink">
              {t("exportTitle")}
            </div>
            <p className="mt-1.5 max-w-[34rem] text-[13px] font-medium leading-relaxed text-muted">
              {source?.description ?? t("exportBody")}
            </p>
          </div>
          <div className="inline-flex rounded-[11px] border border-edge bg-track px-3.5 py-2 text-[12.5px] font-semibold text-ink">
            {t("csvFormat")}
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[.05em] text-muted">
              {t("dateRange")}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {EXPORT_RANGES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRange(r.value)}
                  className={`rounded-full px-4 py-2 text-[12.5px] font-semibold transition ${
                    range === r.value
                      ? "bg-primary text-onprimary"
                      : "bg-track text-muted hover:text-ink"
                  }`}
                >
                  {t(RANGE_KEYS[r.value])}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[14px] border border-edge bg-track/40 p-4">
            <div className="text-[11px] font-bold uppercase tracking-[.05em] text-muted">
              {t("included")}
            </div>
            <div className="mt-1 text-[27px] font-bold tracking-[-.03em] tabular-nums text-ink">
              {count}
            </div>
            <div className="mt-1 text-[12px] font-medium text-muted">{t("inThisExport")}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3.5 rounded-[18px] border border-edge bg-card p-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[12px] bg-track text-muted">
          <FileText size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-ink">
            {source?.filename ?? "sprout-transactions"}.csv
          </div>
          <div className="mt-0.5 text-[12px] font-medium leading-relaxed text-muted">
            {t("fileMeta", { count })}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={download}
        disabled={count === 0}
        className="action-button flex w-full items-center justify-center gap-2 rounded-[14px] bg-primary py-3.5 text-[14px] font-semibold text-onprimary transition disabled:opacity-50"
      >
        <Download size={16} strokeWidth={2.2} />
        {t("exportN", { count })}
      </button>
      {source?.footer}
      {/* Group exports describe their own scope; the Sprout pitch is personal. */}
      {!source && <ExportHighlights />}
    </div>
  );
}
