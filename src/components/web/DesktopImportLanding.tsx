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
import { useId } from "react";
import { useTranslations } from "next-intl";
import { downloadTextFile } from "@/lib/download";
import { SPROUT_TEMPLATE_CSV, SPROUT_TEMPLATE_FILENAME } from "@/lib/import/template";
import {
  FileDropZone,
  dropPrimaryClass,
  dropSecondaryClass,
} from "@/components/shared/FileDropZone";
import { ImportSourceCard } from "@/components/shared/ImportSourceCard";

/** Upload step of the desktop importer: one source card (CSV file or receipt
 * photo) beside the Smart import capability list. The stepper above already
 * explains the flow, so the side rail doesn't repeat the steps. */
export function DesktopImportLanding({
  onFile,
  receiptEnabled = true,
}: {
  onFile: (file: File | undefined) => void | Promise<void>;
  receiptEnabled?: boolean;
}) {
  const t = useTranslations("importer");
  const csvInputId = useId();

  return (
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
      <ImportSourceCard
        onFile={onFile}
        receiptEnabled={receiptEnabled}
        csv={
          <FileDropZone
            inputId={csvInputId}
            accept=".csv,text/csv"
            onFile={(file) => void onFile(file)}
            icon={<FileUp size={24} strokeWidth={2} />}
            title={t("dropTitle")}
            activeTitle={t("dropActive")}
            body={t("dropBody")}
            hint={t("dragHint")}
            actions={
              <>
                <label htmlFor={csvInputId} className={dropPrimaryClass}>
                  <FileUp size={16} strokeWidth={2} /> {t("browse")}
                </label>
                <button
                  type="button"
                  onClick={() => downloadTextFile(SPROUT_TEMPLATE_FILENAME, SPROUT_TEMPLATE_CSV)}
                  className={dropSecondaryClass}
                >
                  <Download size={16} strokeWidth={2} /> {t("downloadTemplate")}
                </button>
              </>
            }
          />
        }
      />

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
