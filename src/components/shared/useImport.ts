"use client";
import { categoryIdsByLabel } from "@/lib/categories/labels";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { applyMapping } from "@/lib/import/apply-mapping";
import {
  PRESET_OPTIONS,
  detectPreset,
  getPreset,
  type DetectionResult,
  type PresetId,
} from "@/lib/import/presets";
import { preflight, type ImportPreflight } from "@/lib/import/preflight";
import { parseCsv, readCsv } from "@/lib/import/read-csv";
import type { AmountMapping, ImportMapping, ImportSummary, MappedRow } from "@/lib/import/types";
import {
  groupImportPreflight,
  MAX_GROUP_IMPORT_BYTES,
  MAX_GROUP_IMPORT_ROWS,
  reviewRowsToGroupImport,
} from "@/lib/groups/import-preview";
import { noteLedger, rememberImport } from "@/lib/home-notes/pending-import";
import { reviewRowsToEdited, useImportReview } from "./useImportReview";
import type { TransactionCategoryOption } from "./TransactionEntryForm";
import { useStore } from "@/state/store";

/** The stepper's four phases (plan 034), shared by Personal and group imports:
 *  upload → map columns → review & edit → result. */
export type ImportStep = "upload" | "mapping" | "review" | "result";

/** A chosen import source: a registry preset id, or the manual column mapper. */
export type Preset = PresetId | "custom";
export type AmountMode = AmountMapping["mode"];

export interface CustomState {
  date: string;
  merchant: string;
  amountMode: AmountMode;
  amountColumn: string;
  /** Signed mode only: the source puts expenses as POSITIVE (credit-card style),
   *  so the parsed amount is negated into Sprout's convention. */
  amountExpensesArePositive: boolean;
  debitColumn: string;
  creditColumn: string;
  inflowColumn: string;
  outflowColumn: string;
  category: string;
  transactionType: string;
  incomeSource: string;
}

export const EMPTY_CUSTOM: CustomState = {
  date: "",
  merchant: "",
  amountMode: "signed",
  amountColumn: "",
  amountExpensesArePositive: false,
  debitColumn: "",
  creditColumn: "",
  inflowColumn: "",
  outflowColumn: "",
  category: "",
  transactionType: "",
  incomeSource: "",
};

/** Source picker options: every registry preset, then the manual mapper. */
export const PRESET_PICKER: readonly Preset[] = [...PRESET_OPTIONS.map((o) => o.id), "custom"];

/** Shared CSV-import state + actions used by the web and mobile Import screens.
 *  Wraps the pure import lib (parse → detect → map → preflight → preview) and the
 *  POST /api/import call, then refreshes the store on success. */
export interface ImportTarget {
  /** Final import; the dry run is the same path plus `/preview`. */
  endpoint: string;
  categoryNames: string[];
  /** The destination's own categories, offered in the Review step. */
  categories?: TransactionCategoryOption[];
  extraBody: Record<string, unknown>;
  onSuccess: () => Promise<void>;
  onConflict?: () => Promise<void>;
  disabled?: boolean;
  group?: boolean;
  groupId?: string;
  aiDescription?: string;
}
export function useImport(target?: ImportTarget) {
  const refresh = useStore((s) => s.refresh);
  const userId = useStore((s) => s.user?.id);
  const categories = useStore((s) => s.categories);
  const groupImport = target?.group ?? false;
  const categoryNames = useMemo(
    () => target?.categoryNames ?? [...categoryIdsByLabel(categories).keys()],
    [categories, target?.categoryNames],
  );
  const active = useRef(true);
  const pending = useRef<{ signature: string; key: string } | null>(null);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const t = useTranslations("importer");
  const groupT = useTranslations("groups");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [preset, setPresetState] = useState<Preset>("custom");
  const [detection, setDetection] = useState<DetectionResult | null>(null);
  const [custom, setCustomState] = useState<CustomState>(EMPTY_CUSTOM);
  // Preview-level "flip signs" safety net: negates every amount for a file whose
  // sign convention turned out inverted (applies to presets and custom alike).
  const [flipSigns, setFlipSignsState] = useState(false);
  const [result, setResult] = useState<ImportSummary | null>(null);
  const [aiCategorize, setAiCategorize] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Stepper position.
  const [step, setStep] = useState<ImportStep>("upload");
  const review = useImportReview();

  // A failed import describes the previous source/mapping. As soon as either
  // changes, that message is no longer actionable and must not linger.
  function setPreset(next: Preset) {
    setPresetState(next);
    setError("");
  }

  function setCustom(next: CustomState) {
    setCustomState(next);
    setError("");
  }

  function setFlipSigns(next: boolean) {
    setFlipSignsState(next);
    setError("");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    if (
      groupImport &&
      ((file.size ?? 0) > MAX_GROUP_IMPORT_BYTES || readCsv(text).length > MAX_GROUP_IMPORT_ROWS)
    ) {
      setError(groupT("groupImportLimits"));
      return;
    }
    const rows = parseCsv(text);
    const detected = (rows[0] ?? []).map((h) => h.trim());
    const result = detectPreset(detected, file.name);
    setFileName(file.name);
    setCsvText(text);
    setHeaders(detected);
    setResult(null);
    setError("");
    setCustom(EMPTY_CUSTOM);
    setFlipSignsState(false);
    setDetection(result);
    review.resetReview();
    // A chosen file moves the stepper from Upload to the Mapping step.
    setStep("mapping");
    // High-confidence detection selects the source; otherwise fall to the mapper.
    setPreset(result.confidence === "high" ? result.presetId : "custom");
  }

  const categoryMap = useMemo(
    () => (preset === "custom" ? {} : (getPreset(preset)?.categoryMap ?? {})),
    [preset],
  );

  const mapping: ImportMapping | null = useMemo(() => {
    const base =
      preset === "custom" ? buildCustomMapping(custom) : (getPreset(preset)?.mapping ?? null);
    return base ? { ...base, flipSigns: flipSigns || undefined } : null;
  }, [preset, custom, flipSigns]);

  /** The complete, mapped file stays client-side until the user confirms import.
   *  `preview` is only the compact sample; `mappedRows` powers the full review dialog. */
  const mappedRows = useMemo<MappedRow[]>(() => {
    if (!csvText || !mapping) return [];
    try {
      return readCsv(csvText).map((r) => applyMapping(r, mapping));
    } catch {
      return [];
    }
  }, [csvText, mapping]);

  const preview = useMemo(() => mappedRows.filter((row) => row.merchant).slice(0, 5), [mappedRows]);

  /** Validation summary shown before import: valid/invalid counts, amount total,
   *  and unmatched categories. Recomputed when the file or mapping changes. */
  const validation: ImportPreflight | null = useMemo(() => {
    if (!csvText || !mapping) return null;
    try {
      return (groupImport ? groupImportPreflight : preflight)(
        readCsv(csvText),
        mapping,
        categoryMap,
        {
          presetId: preset,
          confidence: detection?.confidence ?? "none",
        },
        categoryNames,
      );
    } catch {
      return null;
    }
  }, [csvText, mapping, categoryMap, preset, detection, categoryNames, groupImport]);

  /** Total meaningful data rows (excluding header and blank spreadsheet padding). */
  const rowCount = useMemo(() => (csvText ? readCsv(csvText).length : 0), [csvText]);

  /** What the dry-run preview receives: a custom mapping (which already carries flipSigns) or a preset id (presets
   *  re-resolve server-side, so flipSigns rides alongside). */
  const sourceBody = useMemo<Record<string, unknown> | null>(() => {
    if (!mapping) return null;
    return preset === "custom"
      ? { csv: csvText, mapping, aiCategorize }
      : { csv: csvText, preset, aiCategorize, ...(flipSigns ? { flipSigns: true } : {}) };
  }, [preset, mapping, csvText, aiCategorize, flipSigns]);

  /** Advance to the Review step by fetching the dry-run preview. Nothing is
   *  written; the returned rows become editable review rows. */
  async function goToReview(): Promise<boolean> {
    if (!sourceBody || busy || target?.disabled) return false;
    setBusy(true);
    setError("");
    try {
      const failure = await review.loadReview(
        `${target?.endpoint ?? "/api/import"}/preview`,
        // A group preview needs the payer: it decides which rows already exist.
        { ...sourceBody, ...target?.extraBody },
      );
      if (!active.current) return false;
      if (failure) setError(failure);
      else setStep("review");
      return !failure;
    } finally {
      if (active.current) setBusy(false);
    }
  }

  async function doImport(): Promise<boolean> {
    if (busy || target?.disabled || review.reviewRows.length === 0) return false;
    return groupImport ? doGroupImport() : doPersonalImport();
  }

  /** Lets Home joke about this import later; see lib/home-notes/import-joke. */
  function leaveForHome() {
    if (userId) rememberImport(noteLedger(userId, target?.groupId), review.reviewRows);
  }

  /** Persist the reviewed, edited rows (personal flow) — the server validates
   *  and upserts them; the CSV never leaves the client at this point. */
  async function doPersonalImport(): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rows: reviewRowsToEdited(review.reviewRows) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? t("importFailed"));
      if (!active.current) return false;
      setResult(body as ImportSummary);
      setStep("result");
      leaveForHome();
      await refresh();
      return true;
    } catch (e) {
      if (active.current) setError(e instanceof Error ? e.message : t("importFailed"));
      return false;
    } finally {
      if (active.current) setBusy(false);
    }
  }

  /** Post the reviewed rows to the group, with a mutationId that stays the same
   *  until something changes, so retrying after a lost response cannot import
   *  twice. A revision conflict refreshes the group and keeps the reviewed rows. */
  async function doGroupImport(): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const payload = {
        rows: reviewRowsToGroupImport(review.reviewRows),
        skipped: review.skippedRows,
        ...target?.extraBody,
      };
      const signature = JSON.stringify(payload);
      if (!pending.current || pending.current.signature !== signature)
        pending.current = { signature, key: crypto.randomUUID() };
      const res = await fetch(target?.endpoint ?? "/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, mutationId: pending.current.key }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409 && active.current) await target?.onConflict?.();
        throw new Error(body.error ?? t("importFailed"));
      }
      pending.current = null;
      if (!active.current) return false;
      setResult(body as ImportSummary);
      setStep("result");
      leaveForHome();
      await target?.onSuccess();
      return true;
    } catch (e) {
      if (active.current) setError(e instanceof Error ? e.message : t("importFailed"));
      return false;
    } finally {
      if (active.current) setBusy(false);
    }
  }

  function reset() {
    pending.current = null;
    setFileName("");
    setCsvText("");
    setHeaders([]);
    setPreset("custom");
    setDetection(null);
    setCustom(EMPTY_CUSTOM);
    setFlipSignsState(false);
    setResult(null);
    setError("");
    review.resetReview();
    setStep("upload");
  }

  return {
    fileName,
    headers,
    preset,
    setPreset,
    detection,
    presetOptions: PRESET_OPTIONS,
    custom,
    setCustom,
    flipSigns,
    setFlipSigns,
    aiCategorize,
    setAiCategorize,
    result,
    busy,
    error,
    mapping,
    preview,
    mappedRows,
    validation,
    rowCount,
    onFile,
    doImport,
    reset,
    // Stepper + review (plan 034).
    step,
    setStep,
    goToReview,
    reviewRows: review.reviewRows,
    setReviewRow: review.setReviewRow,
    removeReviewRow: review.removeReviewRow,
    aiStatus: review.aiStatus,
  };
}

export function buildCustomMapping(c: CustomState): ImportMapping | null {
  if (!c.date || !c.merchant) return null;
  let amount: AmountMapping;
  if (c.amountMode === "signed") {
    if (!c.amountColumn) return null;
    amount = {
      mode: "signed",
      column: c.amountColumn,
      expensesArePositive: c.amountExpensesArePositive || undefined,
    };
  } else if (c.amountMode === "debitCredit") {
    if (!c.debitColumn || !c.creditColumn) return null;
    amount = { mode: "debitCredit", debitColumn: c.debitColumn, creditColumn: c.creditColumn };
  } else if (c.amountMode === "inflowOutflow") {
    if (!c.inflowColumn || !c.outflowColumn) return null;
    amount = {
      mode: "inflowOutflow",
      inflowColumn: c.inflowColumn,
      outflowColumn: c.outflowColumn,
    };
  } else {
    // The manual mapper only exposes the three column-based modes; signedByType
    // is preset-only. Guard so an unexpected mode can't build a broken mapping.
    return null;
  }
  return {
    name: "Custom",
    date: { column: c.date },
    merchant: { column: c.merchant },
    amount,
    category: c.category ? { column: c.category } : undefined,
    transactionType: c.transactionType ? { column: c.transactionType } : undefined,
    incomeSource: c.incomeSource ? { column: c.incomeSource } : undefined,
  };
}
