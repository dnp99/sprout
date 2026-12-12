"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, FileText, Info, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { Toggle } from "@/components/ui/controls";
import { RemoveFileButton } from "@/components/shared/RemoveFileButton";
import { PRESET_PICKER, type useImport } from "@/components/shared/useImport";
import { getPreset } from "@/lib/import/presets";
import { CustomMappingFields } from "./CustomMappingFields";

type ImportState = ReturnType<typeof useImport>;

/** The Map step's main card, shared by desktop and mobile. Top to bottom:
 *  the uploaded file (with remove), the detected format as a confident result
 *  line (the full format picker hides behind "Change format" because most files
 *  are detected correctly), file health as stat tiles, custom column pickers
 *  when needed, the AI switch, and the continue action. */
export function MappingCard({
  imp,
  group = false,
  aiDescription,
  ctaLabel,
  ctaDisabled,
  onContinue,
  footer,
  compact = false,
}: {
  imp: ImportState;
  group?: boolean;
  aiDescription?: string;
  ctaLabel: string;
  ctaDisabled: boolean;
  onContinue: () => void;
  /** Extra content above the action (e.g. group skip details). */
  footer?: ReactNode;
  compact?: boolean;
}) {
  const t = useTranslations("importer");
  const { detection, preset, setPreset, validation, error } = imp;
  const detected = detection?.confidence === "high";
  // Open the picker when detection wasn't confident or the user is mapping by hand.
  const [pickerOpen, setPickerOpen] = useState(!detected || preset === "custom");
  const [aiInfoOpen, setAiInfoOpen] = useState(false);
  const presetLabel = (p: (typeof PRESET_PICKER)[number]) =>
    p === "custom" ? t("presetCustom") : (getPreset(p)?.label ?? p);
  const skipped = validation ? validation.totalRows - validation.validRows : 0;

  return (
    <div
      data-cozy-surface="peach"
      className={`rounded-[18px] border border-edge bg-card ${compact ? "p-4" : "p-5"}`}
    >
      <div className="flex items-center gap-3">
        <span className="feature-icon flex h-10 w-10 flex-none items-center justify-center rounded-[11px] bg-track text-muted">
          <FileText size={18} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink">{imp.fileName}</div>
          <div className="mt-0.5 text-[12px] font-medium text-muted">
            {t("rowsDetected", { count: imp.rowCount })}
          </div>
        </div>
        <RemoveFileButton fileName={imp.fileName} onClick={imp.reset} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-edge pt-4">
        <div className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-ink">
          {detected && preset !== "custom" ? (
            <>
              <CircleCheck size={17} strokeWidth={2.2} className="flex-none text-green" />
              {t("detected", { source: presetLabel(preset) })}
            </>
          ) : (
            <>
              <SlidersHorizontal size={16} strokeWidth={2} className="flex-none text-primary" />
              {preset === "custom" ? t("presetCustom") : t("pickFormat")}
            </>
          )}
        </div>
        <button
          type="button"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen(!pickerOpen)}
          className="min-h-11 text-[12.5px] font-semibold text-primary hover:underline"
        >
          {pickerOpen ? t("hideFormats") : t("changeFormat")}
        </button>
      </div>

      {pickerOpen && (
        <div className="mt-1 flex flex-wrap gap-2">
          {PRESET_PICKER.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={preset === p}
              onClick={() => setPreset(p)}
              className={`rounded-[10px] px-3.5 py-2 text-[12.5px] font-semibold transition ${
                preset === p ? "bg-primary text-onprimary" : "bg-track text-muted hover:text-ink"
              }`}
            >
              {presetLabel(p)}
            </button>
          ))}
        </div>
      )}

      {validation && validation.totalRows > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label={t("statReady")} value={validation.validRows} tone="good" />
          <Stat label={t("statSkipped")} value={skipped} tone={skipped > 0 ? "warn" : "muted"} />
          <Stat label={t("statCategorize")} value={validation.unmatchedCategories} tone="muted" />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-[10px] border border-primary/30 bg-primary-soft px-3 py-2 text-[13px] font-semibold text-primary-dark"
        >
          {error}
        </div>
      )}

      {preset === "custom" && (
        <CustomMappingFields
          headers={imp.headers}
          custom={imp.custom}
          setCustom={imp.setCustom}
          showIncomeSource={!group}
          columns={compact ? 1 : 2}
        />
      )}

      <div className="mt-4 rounded-[14px] bg-bg px-3 py-1">
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1 text-[13px] font-semibold text-ink">{t("aiTitle")}</span>
          <button
            type="button"
            aria-label={t("aiInfo")}
            aria-expanded={aiInfoOpen}
            onClick={() => setAiInfoOpen(!aiInfoOpen)}
            className="flex h-11 w-9 flex-none items-center justify-center text-muted hover:text-ink"
          >
            <Info size={16} strokeWidth={2} />
          </button>
          <Toggle
            on={imp.aiCategorize}
            onClick={() => imp.setAiCategorize(!imp.aiCategorize)}
            label={t("aiTitle")}
          />
        </div>
        {aiInfoOpen && (
          <p className="pb-3 text-[12px] font-medium leading-relaxed text-muted">
            {aiDescription ?? t("aiBodyWeb")}
          </p>
        )}
      </div>

      {footer}

      <div className={`mt-4 flex ${compact ? "" : "justify-end"}`}>
        <button
          type="button"
          onClick={onContinue}
          disabled={ctaDisabled}
          className={`min-h-11 rounded-[12px] bg-primary px-5 py-3 text-[14px] font-semibold text-onprimary disabled:opacity-50 ${
            compact ? "w-full" : ""
          }`}
        >
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "good" | "warn" | "muted";
}) {
  const color = tone === "good" ? "text-green" : tone === "warn" ? "text-danger" : "text-ink";
  return (
    <div className="rounded-[12px] bg-bg px-3 py-2.5">
      <div className="text-[11px] font-semibold text-muted">{label}</div>
      <div className={`mt-0.5 text-[20px] font-bold tabular-nums tracking-[-.02em] ${color}`}>
        {value}
      </div>
    </div>
  );
}
