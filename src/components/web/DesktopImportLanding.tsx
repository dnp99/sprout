"use client";

import {
  Download,
  FileUp,
  Landmark,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tags,
} from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { downloadTextFile } from "@/lib/download";
import { SPROUT_TEMPLATE_CSV, SPROUT_TEMPLATE_FILENAME } from "@/lib/import/template";

/** Upload step of the desktop importer. The card itself is the drop target so
 * users can drag a CSV straight in; the stepper above already explains the flow,
 * so the side rail only lists capabilities instead of repeating the steps. */
export function DesktopImportLanding({ onFile }: { onFile: (file: File | undefined) => void }) {
  const t = useTranslations("importer");
  const [dragging, setDragging] = useState(false);

  return (
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="rounded-[18px] border border-edge bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-primary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[.05em] text-primary-dark">
            {t("csvImport")}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-subtle">
            {t("anyBank")}
          </span>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            // Ignore leave events fired when the pointer moves onto a child.
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            onFile(event.dataTransfer.files?.[0]);
          }}
          className={`mt-4 flex flex-col items-center rounded-[14px] border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? "border-primary bg-primary-soft" : "border-edge bg-bg/40"
          }`}
        >
          <span
            className={`flex h-14 w-14 items-center justify-center rounded-[14px] ${
              dragging ? "bg-primary text-onprimary" : "bg-track text-primary"
            }`}
          >
            <FileUp size={24} strokeWidth={2} />
          </span>
          <div className="mt-4 max-w-[30rem] text-[20px] font-bold tracking-[-.02em] text-ink">
            {dragging ? t("dropActive") : t("dropTitle")}
          </div>
          <div className="mt-2 max-w-[32rem] text-[13px] font-medium leading-relaxed text-muted">
            {t("dropBody")}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <label
              htmlFor="desktop-csv-upload"
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13px] font-semibold text-onprimary"
            >
              <FileUp size={16} strokeWidth={2} /> {t("browse")}
            </label>
            <button
              type="button"
              onClick={() => downloadTextFile(SPROUT_TEMPLATE_FILENAME, SPROUT_TEMPLATE_CSV)}
              className="flex min-h-11 items-center gap-2 rounded-[12px] border border-edge bg-card px-4 text-[13px] font-semibold text-ink transition hover:border-soft-border"
            >
              <Download size={16} strokeWidth={2} /> {t("downloadTemplate")}
            </button>
          </div>
          <div className="mt-3 text-[12px] font-medium text-subtle">{t("dragHint")}</div>
        </div>

        <input
          id="desktop-csv-upload"
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => onFile(event.target.files?.[0])}
        />
      </div>

      <ImportInfoPanel title={t("smartImport")}>
        <CapabilityRow
          icon={<Landmark size={15} strokeWidth={2} />}
          title={t("capBankTitle")}
          body={t("capBankBody")}
        />
        <CapabilityRow
          icon={<Sparkles size={15} strokeWidth={2} />}
          title={t("capAiTitle")}
          body={t("capAiBody")}
        />
        <CapabilityRow
          icon={<Tags size={15} strokeWidth={2} />}
          title={t("rulesTitle")}
          body={t("rulesBody")}
        />
        <CapabilityRow
          icon={<SlidersHorizontal size={15} strokeWidth={2} />}
          title={t("capAmountsTitle")}
          body={t("capAmountsBody")}
        />
        <CapabilityRow
          icon={<ShieldCheck size={15} strokeWidth={2} />}
          title={t("capDupTitle")}
          body={t("capDupBody")}
        />
      </ImportInfoPanel>
    </div>
  );
}

export function ImportInfoPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] border border-edge bg-card p-5">
      <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{title}</div>
      <div className="mt-4 space-y-3">{children}</div>
    </div>
  );
}

function CapabilityRow({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[9px] bg-track text-primary">
        {icon}
      </span>
      <div>
        <div className="text-[13px] font-semibold text-ink">{title}</div>
        <div className="mt-0.5 text-[12px] font-medium leading-relaxed text-muted">{body}</div>
      </div>
    </div>
  );
}
