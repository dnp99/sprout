"use client";
import { Tabs, TabPanel } from "@/components/ui/Tabs";

import { useEffect, useMemo, useState } from "react";
import { ImportComplete } from "@/components/shared/ImportComplete";
import { importIsoRange } from "@/lib/import/display";
import type { ImportTarget } from "@/components/shared/useImport";
import type { ExportSource } from "@/components/shared/ExportPanel";
import { ExportPanel } from "@/components/shared/ExportPanel";
import { ImportAllRowsDialog } from "@/components/shared/ImportAllRowsDialog";
import { ImportConfirmDialog } from "@/components/shared/ImportConfirmDialog";
import { ReviewImportBar } from "@/components/shared/import-review/ReviewImportBar";
import { ImportReviewPanel } from "@/components/shared/ImportReviewPanel";
import { MappingCard } from "@/components/shared/import-map/MappingCard";
import { MappingPreview } from "@/components/shared/import-map/MappingPreview";
import { GROUP_IMPORT_STEPS, ImportStepper } from "@/components/shared/ImportStepper";
import { PortTabs, type PortTab } from "@/components/shared/PortTabs";
import { HeaderActions } from "@/components/shared/HeaderActions";
import { useImport } from "@/components/shared/useImport";
import { DesktopImportLanding, ImportInfoPanel } from "@/components/web/DesktopImportLanding";
import { useFormatters } from "@/i18n/useFormatters";
import { useStore } from "@/state/store";
import { useTranslations } from "next-intl";

export function Import({
  target,
  exportSource,
  controls,
  confirmation,
  onViewTransactions,
  onBusyChange,
}: {
  target?: ImportTarget;
  exportSource?: ExportSource;
  controls?: React.ReactNode;
  confirmation?: React.ReactNode;
  onViewTransactions?: () => void;
  onBusyChange?: (busy: boolean) => void;
} = {}) {
  const set = useStore((s) => s.set);
  const categories = useStore((s) => s.categories);
  const t = useTranslations("importer");
  const fmt = useFormatters();
  const [tab, setTab] = useState<PortTab>("import");
  const [allRowsOpen, setAllRowsOpen] = useState(false);
  const [importConfirmOpen, setImportConfirmOpen] = useState(false);
  const imp = useImport(target);
  const {
    headers,
    flipSigns,
    setFlipSigns,
    result,
    fileName,
    busy,
    error,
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
  const group = target?.group ?? false;
  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, parentId: c.parentId })),
    [categories],
  );
  // The review step exists only for the personal flow; group stays single-shot.
  const inReview = !group && step === "review";
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  const viewTransactions = onViewTransactions ?? (() => set({ webView: "transactions" }));
  // Done step: open Transactions on just this import's uncategorized rows.
  const viewUncategorized = () => {
    const range = importIsoRange(reviewRows);
    set({
      webView: "transactions",
      webTxnType: "uncategorized",
      webDateFrom: range?.from ?? "",
      webDateTo: range?.to ?? "",
      webTxnSelectedMonth: false,
    });
  };

  const continueDisabled =
    busy ||
    Boolean(target?.disabled) ||
    !mapping ||
    preview.length === 0 ||
    (group && !validation?.validRows);
  const continueFromMapping = () => (group ? setImportConfirmOpen(true) : void goToReview());

  async function confirmImport() {
    // No success toast: the Done step already says it, with its own actions.
    if (await doImport()) setImportConfirmOpen(false);
  }

  return (
    <Tabs value={tab} onChange={setTab} stabilize>
      <fieldset disabled={busy} className="mt-4 min-w-0 w-full border-0 p-0">
        <HeaderActions>
          {/* Portaled out of the fieldset, so it needs its own busy lock. */}
          <PortTabs disabled={busy} />
        </HeaderActions>
        <TabPanel values={["export", "import"]}>
          {tab === "import" && controls}
          {tab === "import" && error && headers.length === 0 && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}

          {tab === "export" ? (
            <div className="mt-4">
              <ExportPanel source={exportSource} />
            </div>
          ) : headers.length === 0 ? (
            <>
              <ImportStepper step={step} steps={group ? GROUP_IMPORT_STEPS : undefined} />
              <fieldset disabled={target?.disabled}>
                <DesktopImportLanding
                  onFile={onFile}
                  receiptEnabled={!target?.disabled}
                  channelMatch={!group}
                />
              </fieldset>
            </>
          ) : result ? (
            <>
              <ImportStepper step={step} complete steps={group ? GROUP_IMPORT_STEPS : undefined} />
              <ImportComplete
                result={result}
                rows={group ? mappedRows : reviewRows}
                fileName={fileName}
                group={group}
                onViewTransactions={viewTransactions}
                onViewUncategorized={group ? undefined : viewUncategorized}
                onImportAnother={reset}
              />
            </>
          ) : inReview ? (
            <>
              <ImportStepper step={step} />
              <div className="mt-4 rounded-[18px] border border-edge bg-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">
                      {t("stepReview")}
                    </div>
                    <div className="mt-1 text-[18px] font-bold tracking-[-.02em] text-ink">
                      {t("reviewTitle")}
                    </div>
                  </div>
                </div>
                {reviewError && (
                  <div
                    role="alert"
                    className="mt-3 rounded-[10px] border border-primary/30 bg-primary-soft px-3 py-2 text-[13px] font-semibold text-primary-dark"
                  >
                    {reviewError}
                  </div>
                )}
                <div className="mt-4">
                  <ImportReviewPanel
                    rows={reviewRows}
                    categories={categoryOptions}
                    onEdit={setReviewRow}
                    onRemove={removeReviewRow}
                    aiStatus={aiStatus}
                    variant="table"
                    locale={fmt.locale}
                    money={(c) => fmt.money(c, { signed: true })}
                  />
                </div>
                <ReviewImportBar
                  rows={reviewRows}
                  money={(c) => fmt.money(c, { signed: true })}
                  busy={busy}
                  onBack={() => setStep("mapping")}
                  onImport={() => void confirmImport()}
                />
              </div>
            </>
          ) : (
            <>
              <ImportStepper step={step} steps={group ? GROUP_IMPORT_STEPS : undefined} />
              <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <MappingCard
                  imp={imp}
                  group={group}
                  aiDescription={target?.aiDescription}
                  ctaLabel={
                    busy ? t("preparingReview") : group ? t("importCta") : t("continueReview")
                  }
                  ctaDisabled={continueDisabled}
                  onContinue={continueFromMapping}
                  footer={
                    target?.group &&
                    validation &&
                    validation.invalidRows.length > 0 && (
                      <details className="mt-3 text-xs text-muted">
                        <summary className="min-h-11 cursor-pointer py-3">
                          {t("willSkip", { count: validation.totalRows - validation.validRows })}
                        </summary>
                        <ul className="space-y-1">
                          {validation.invalidRows.map((row) => (
                            <li key={row.row}>
                              {row.row}: {row.reason}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )
                  }
                />

                {preview.length > 0 ? (
                  <MappingPreview
                    rows={preview}
                    totalRows={mappedRows.length}
                    flipSigns={flipSigns}
                    onFlipSigns={() => setFlipSigns(!flipSigns)}
                    onViewAll={() => setAllRowsOpen(true)}
                  />
                ) : (
                  <ImportInfoPanel title={t("previewLabel")}>
                    <div className="rounded-[14px] bg-bg p-4">
                      <div className="text-[13px] font-semibold text-ink">
                        {t("previewEmptyTitle")}
                      </div>
                      <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-muted">
                        {t("previewEmptyBody")}
                      </p>
                    </div>
                  </ImportInfoPanel>
                )}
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
                      label: group ? t("importCta") : t("continueReview"),
                      disabled: continueDisabled,
                      run: continueFromMapping,
                    }
                  : undefined
              }
            />
          )}
          {importConfirmOpen && (
            <ImportConfirmDialog
              rowCount={target?.group ? (validation?.validRows ?? 0) : mappedRows.length}
              details={confirmation}
              busy={busy}
              onCancel={() => setImportConfirmOpen(false)}
              onReview={() => setAllRowsOpen(true)}
              onConfirm={() => void confirmImport()}
            />
          )}
        </TabPanel>
      </fieldset>
    </Tabs>
  );
}
