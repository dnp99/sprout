"use client";

import { useState } from "react";
import { useStore } from "@/state/store";
import { DEFAULT_PERSONAL_PREFS } from "@/lib/group-personal/dto";
import {
  previewExpenseShare,
  previewRefundEffect,
  type ShareDraft,
} from "@/lib/group-personal/preview";
import { resolvePersonalCategory } from "@/lib/group-personal/share";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import type { Category } from "@/lib/types";

const NO_CATEGORIES: Category[] = [];

/**
 * State for plan 036's "Add my share to Personal" option in the group modal.
 * New records start from the member's last choice in this group; edits start
 * from whether the record is already in their Personal ledger.
 */
export function usePersonalShare(
  data: GroupSnapshot,
  draft: ShareDraft,
  existing: GroupEntry | null,
  refund: GroupEntry | null,
  /** A moved purchase keeps the category its owner already gave it. */
  startCategoryId?: string,
) {
  const personalCategories = useStore((s) => s.categories) ?? NO_CATEGORIES;
  const context = data.personal;
  const prefs = context?.prefs ?? DEFAULT_PERSONAL_PREFS;
  const linked = !!existing && !!context?.linkedEntryIds.includes(existing.id);
  const [enabled, setEnabled] = useState(existing ? linked : prefs.lastChecked);
  // undefined = untouched, so the remembered/same-name category keeps following
  // the group category the member is picking.
  const [chosen, setChosen] = useState<string | undefined>(startCategoryId);

  const isRefund = draft.kind === "refund";
  const original =
    refund ??
    (existing?.refundOf
      ? (data.reportEntries ?? data.entries).find((e) => e.id === existing.refundOf)
      : undefined);
  const refundEffect =
    isRefund && original
      ? previewRefundEffect(
          data,
          original,
          draft.cents,
          existing?.kind === "refund" ? existing : null,
        )
      : null;

  const visible = !!context && prefs.showOption && draft.kind === "expense";
  const basis = visible ? previewExpenseShare(data, draft, existing) : null;
  const resolved = resolvePersonalCategory(
    data.categories.find((c) => c.id === draft.categoryId),
    context?.categoryMaps ?? {},
    prefs.defaultCategoryId,
    personalCategories,
  );
  // A linked copy's category is the member's own Personal choice; edit it there.
  const showCategory = !linked;
  const categoryId = chosen ?? resolved ?? "";

  return {
    visible,
    basis,
    enabled,
    setEnabled,
    categoryId,
    setCategoryId: setChosen,
    showCategory,
    personalCategories,
    refundEffect,
    /** Ticked or unticked since the record was opened. */
    changed: visible && enabled !== linked,
    /** Unchecking an existing linked record deletes a Personal row: confirm first. */
    needsRemoveConfirm: linked && !enabled,
    linkedAmountCents: basis ? basis.refundShareCents - basis.shareCents : 0,
    /** The operation field, or undefined when the option isn't shown. */
    payload: visible
      ? {
          enabled,
          ...(showCategory && enabled && { personalCategoryId: categoryId || null }),
        }
      : undefined,
  };
}
