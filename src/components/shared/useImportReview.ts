"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { EditedImportRow } from "@/lib/import/edited-rows";
import type { ImportPreview, ReviewRow } from "@/lib/import/types";

/** Where the automatic AI categorization pass stands for the Review step.
 *  `loading` while the preview request is in flight (it runs auto-AI on
 *  still-uncategorized merchants), `ready` once rows are in, `error` on failure. */
export type AiStatus = "idle" | "loading" | "ready" | "error";

/** Review-step slice of the import flow (plan 034). Kept in its own hook so the
 *  main `useImport` stays under the code-hygiene ceiling. Owns the editable
 *  review rows, the per-row edit/remove actions, and the preview fetch that
 *  fills them (including its AI status). Personal-only for now — group import
 *  reaches parity in a later slice. */
export function useImportReview() {
  const t = useTranslations("importer");
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatus>("idle");
  const [reviewError, setReviewError] = useState("");
  // Guard against setting state after the screen unmounts mid-request.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setReviewRow = useCallback((clientId: string, patch: Partial<ReviewRow>) => {
    setReviewRows((rows) => rows.map((r) => (r.clientId === clientId ? { ...r, ...patch } : r)));
  }, []);

  const removeReviewRow = useCallback((clientId: string) => {
    setReviewRows((rows) => rows.filter((r) => r.clientId !== clientId));
  }, []);

  /** Dry-run the import: POST the source body to `/api/import/preview` and load
   *  the returned rows for editing. Returns whether it succeeded so the caller
   *  can advance the stepper only on success. */
  const loadReview = useCallback(
    async (sourceBody: Record<string, unknown>): Promise<boolean> => {
      setAiStatus("loading");
      setReviewError("");
      try {
        const res = await fetch("/api/import/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(sourceBody),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? t("importFailed"));
        if (!mounted.current) return false;
        setReviewRows((body as ImportPreview).rows ?? []);
        setAiStatus("ready");
        return true;
      } catch (e) {
        if (mounted.current) {
          setAiStatus("error");
          setReviewError(e instanceof Error ? e.message : t("importFailed"));
        }
        return false;
      }
    },
    [t],
  );

  const resetReview = useCallback(() => {
    setReviewRows([]);
    setAiStatus("idle");
    setReviewError("");
  }, []);

  return {
    reviewRows,
    setReviewRow,
    removeReviewRow,
    loadReview,
    aiStatus,
    reviewError,
    resetReview,
  };
}

/** Project the edited review rows into the shape `POST /api/import` validates:
 *  the user's confirmed `categoryId` is the (possibly overridden) suggestion,
 *  and preview-only fields (clientId, categorySource, duplicate) are dropped. */
export function reviewRowsToEdited(rows: readonly ReviewRow[]): EditedImportRow[] {
  return rows.map((r) => ({
    merchant: r.merchant,
    amountCents: r.amountCents,
    occurredAt: r.occurredAt,
    kind: r.kind,
    excludeFromBudget: r.excludeFromBudget,
    categoryId: r.suggestedCategoryId,
    incomeSourceId: r.incomeSourceId,
    sourceCategory: r.sourceCategory,
    sourceAccount: r.sourceAccount,
    note: r.note,
  }));
}
