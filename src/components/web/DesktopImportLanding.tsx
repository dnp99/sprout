"use client";

import { Download, FileUp } from "lucide-react";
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
import { ImportHighlights } from "@/components/shared/ImportHighlights";

/** Upload step of the desktop importer: one source card (CSV file or receipt
 * photo) beside the Why Sprout highlights. The stepper above already
 * explains the flow, so the side rail doesn't repeat the steps. */
export function DesktopImportLanding({
  onFile,
  receiptEnabled = true,
  channelMatch = true,
}: {
  onFile: (file: File | undefined) => void | Promise<void>;
  receiptEnabled?: boolean;
  channelMatch?: boolean;
}) {
  const t = useTranslations("importer");
  const csvInputId = useId();

  return (
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_380px]">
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

      <ImportHighlights channelMatch={channelMatch} />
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
