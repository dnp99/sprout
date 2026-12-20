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
 *  fills them (including its AI status). Shared by Personal and group imports;
 *  the caller names the preview endpoint. */
export function useImportReview() {
  const t = useTranslations("importer");
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatus>("idle");
  // Rows the file had that the destination cannot store (group imports).
  const [skippedRows, setSkippedRows] = useState(0);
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

  /** Dry-run the import: POST the source body to the preview endpoint and load
   *  the returned rows for editing. Returns null on success, else the message, so
   *  the hook can show it on the step the user is still on. */
  const loadReview = useCallback(
    async (endpoint: string, sourceBody: Record<string, unknown>): Promise<string | null> => {
      // With AI switched off there is nothing to announce.
      const ai = sourceBody.aiCategorize === true;
      setAiStatus(ai ? "loading" : "idle");
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(sourceBody),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? t("importFailed"));
        if (!mounted.current) return null;
        const preview = body as ImportPreview;
        setReviewRows(preview.rows ?? []);
        setSkippedRows(preview.skipped ?? 0);
        setAiStatus(ai ? "ready" : "idle");
        return null;
      } catch (e) {
        if (mounted.current) setAiStatus("error");
        return e instanceof Error ? e.message : t("importFailed");
      }
    },
    [t],
  );

  const resetReview = useCallback(() => {
    setReviewRows([]);
    setSkippedRows(0);
    setAiStatus("idle");
  }, []);

  return {
    reviewRows,
    setReviewRow,
    removeReviewRow,
    loadReview,
    aiStatus,
    skippedRows,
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
