"use client";
import { Tabs, TabPanel } from "@/components/ui/Tabs";

import { CheckCircle2, Download, FileUp, ShieldCheck } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { ImportSourceCard } from "@/components/shared/ImportSourceCard";
import { ImportHighlights } from "@/components/shared/ImportHighlights";
import {
  FileDropZone,
  dropPrimaryClass,
  dropSecondaryClass,
} from "@/components/shared/FileDropZone";
import { ExportPanel } from "@/components/shared/ExportPanel";
import { ImportAllRowsDialog } from "@/components/shared/ImportAllRowsDialog";
import { ImportReviewPanel } from "@/components/shared/ImportReviewPanel";
import { MappingCard } from "@/components/shared/import-map/MappingCard";
import { MappingPreview } from "@/components/shared/import-map/MappingPreview";
import { ImportStepper } from "@/components/shared/ImportStepper";
import { PortTabs, type PortTab } from "@/components/shared/PortTabs";
import { useImport } from "@/components/shared/useImport";
import { SPROUT_TEMPLATE_CSV, SPROUT_TEMPLATE_FILENAME } from "@/lib/import/template";
import { downloadTextFile } from "@/lib/download";
import { ScreenHeader } from "@/components/ui/headers";
import { useFormatters } from "@/i18n/useFormatters";
import { useStore } from "@/state/store";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";

/** Mobile Import / Export: CSV export + import wizard (upload → map → done).
 *  Shares all import logic with the web screen via useImport. */
export function Import() {
  const goMobile = useStore((s) => s.goMobile);
  const categories = useStore((s) => s.categories);
  const { showToast } = useToast();
  const t = useTranslations("importer");
  const fmt = useFormatters();
  const csvInputId = useId();
  const [tab, setTab] = useState<PortTab>("import");
  const [allRowsOpen, setAllRowsOpen] = useState(false);
  const imp = useImport();
  const {
    fileName,
    flipSigns,
    setFlipSigns,
    result,
    busy,
    mapping,
    preview,
    mappedRows,
    validation,
    onFile,
    doImport,
    reset,
    step,
    setStep,
    goToReview,
    reviewRows,
    setReviewRow,
    removeReviewRow,
    aiStatus,
    reviewError,
  } = imp;
  const continueDisabled = busy || !mapping || preview.length === 0;
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, parentId: c.parentId })),
    [categories],
  );
  const inReview = step === "review";

  async function confirmImport() {
    if (await doImport()) {
      showToast(
        t("importComplete"),
        "success",
        { label: t("viewTransactions"), onClick: () => goMobile("history") },
        8000,
      );
    }
  }

  return (
    <Tabs value={tab} onChange={setTab} stabilize>
      <div className="px-[22px] pb-4 pt-3">
        <ScreenHeader title={t("title")} onBack={() => goMobile("history")} />

        <div className="mt-3">
          <PortTabs fullWidth />
        </div>

        <TabPanel values={["export", "import"]}>
          {tab === "export" ? (
            <div className="mt-4">
              <ExportPanel />
            </div>
          ) : result ? (
            <div className="mt-4 rounded-[22px] border border-soft-border bg-primary-soft p-5 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-card text-primary">
                <CheckCircle2 size={28} strokeWidth={2.2} />
              </span>
              <div className="mt-3.5 text-[20px] font-bold tracking-[-.02em] text-ink">
                {t("importComplete")}
              </div>
              <div className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-muted">
                {[
                  t("resAddedM", { count: result.imported }),
                  t("resExcluded", { count: result.excluded }),
                  ...(result.aiCategorized > 0
                    ? [t("resAi", { count: result.aiCategorized })]
                    : []),
                  ...(result.reconciled > 0
                    ? [t("resReconciledM", { count: result.reconciled })]
                    : []),
                  t("resUncatM", { count: result.uncategorized }),
                ].join(" · ")}
              </div>
              <button
                type="button"
                onClick={() => goMobile("history")}
                className="mt-5 w-full rounded-[14px] bg-primary py-3 text-[14px] font-semibold text-onprimary"
              >
                {t("viewTransactions")}
              </button>
              <button
                type="button"
                onClick={reset}
                className="mt-1 flex min-h-11 w-full items-center justify-center text-[13px] font-semibold text-primary-dark"
              >
                {t("importAnother")}
              </button>
            </div>
          ) : !fileName ? (
            <>
              <ImportStepper step={step} />
              <div className="mt-4">
                <ImportSourceCard
                  compact
                  onFile={onFile}
                  csv={
                    <>
                      <FileDropZone
                        inputId={csvInputId}
                        accept=".csv,text/csv"
                        onFile={(file) => void onFile(file)}
                        icon={<FileUp size={24} strokeWidth={2} />}
                        title={t("uploadTitleMobile")}
                        activeTitle={t("dropActive")}
                        body={t("uploadBodyMobile")}
                        actions={
                          <>
                            <label htmlFor={csvInputId} className={dropPrimaryClass}>
                              <FileUp size={16} strokeWidth={2} /> {t("chooseFile")}
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                downloadTextFile(SPROUT_TEMPLATE_FILENAME, SPROUT_TEMPLATE_CSV)
                              }
                              className={dropSecondaryClass}
                            >
                              <Download size={16} strokeWidth={2} /> {t("downloadTemplate")}
                            </button>
                          </>
                        }
                      />
                    </>
                  }
                />
              </div>

              <div className="mt-3">
                <ImportHighlights />
              </div>
            </>
          ) : inReview ? (
            <>
              <ImportStepper step={step} />
              <SectionCard
                title={t("stepReview")}
                subtitle={t("reviewCount", { count: reviewRows.length })}
                className="mt-4"
              >
                {reviewError && (
                  <div
                    role="alert"
                    className="mb-3 rounded-[12px] border border-primary/30 bg-primary-soft px-3 py-2 text-[12.5px] font-semibold text-primary-dark"
                  >
                    {reviewError}
                  </div>
                )}
                <ImportReviewPanel
                  rows={reviewRows}
                  categories={categoryOptions}
                  onEdit={setReviewRow}
                  onRemove={removeReviewRow}
                  aiStatus={aiStatus}
                  variant="cards"
                  locale={fmt.locale}
                  money={(c) => fmt.money(c, { signed: true })}
                />
              </SectionCard>
              <button
                type="button"
                onClick={() => void confirmImport()}
                disabled={busy || reviewRows.length === 0}
                className="mt-4 w-full rounded-[16px] bg-primary py-3.5 text-[15px] font-semibold text-onprimary disabled:opacity-50"
              >
                {busy ? t("importing") : t("importN", { count: reviewRows.length })}
              </button>
              <button
                type="button"
                onClick={() => setStep("mapping")}
                className="mt-1 flex min-h-11 w-full items-center justify-center text-[13px] font-semibold text-muted"
              >
                {t("back")}
              </button>
            </>
          ) : (
            <>
              <ImportStepper step={step} />
              <div className="mt-4">
                <MappingCard
                  imp={imp}
                  compact
                  aiDescription={t("aiBodyMobile")}
                  ctaLabel={busy ? t("preparingReview") : t("continueReview")}
                  ctaDisabled={continueDisabled}
                  onContinue={() => void goToReview()}
                />
              </div>

              {preview.length > 0 && (
                <div className="mt-4">
                  <MappingPreview
                    rows={preview}
                    totalRows={mappedRows.length}
                    flipSigns={flipSigns}
                    onFlipSigns={() => setFlipSigns(!flipSigns)}
                    onViewAll={() => setAllRowsOpen(true)}
                  />
                </div>
              )}

              <div className="mt-4 rounded-[16px] border border-edge bg-card p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                  <ShieldCheck size={15} strokeWidth={2} className="text-primary" />
                  {t("behaviorTitle")}
                </div>
                <p className="mt-1.5 text-[12px] font-medium leading-relaxed text-muted">
                  {t("behaviorBody")}
                </p>
              </div>
            </>
          )}
          {allRowsOpen && (
            <ImportAllRowsDialog
              rows={mappedRows}
              invalidRows={validation?.invalidRows}
              totalCents={validation?.amountTotalCents}
              onClose={() => setAllRowsOpen(false)}
              onContinue={
                step === "mapping"
                  ? {
                      label: t("continueReview"),
                      disabled: continueDisabled,
                      run: () => void goToReview(),
                    }
                  : undefined
              }
            />
          )}
        </TabPanel>
      </div>
    </Tabs>
  );
}

function SectionCard({
  title,
  subtitle,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-[20px] border border-edge bg-card p-4 ${className ?? ""}`.trim()}>
      <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{title}</div>
      {subtitle ? (
        <div className="mt-1 text-[12.5px] font-medium leading-relaxed text-muted">{subtitle}</div>
      ) : null}
      <div className="mt-4">{children}</div>
    </div>
  );
}
