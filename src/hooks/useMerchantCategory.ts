"use client";

import { useEffect, useState } from "react";
import type { CategoryLookup } from "./useCategoryLookup";

/** Fills the category a merchant is known by. It only ever touches an empty
 * category or one it filled itself, so a person's own choice always stands. */
export function useMerchantCategory({
  lookup,
  merchant,
  categoryId,
  onChange,
  settled,
}: {
  /** Omitted where suggestions don't apply: income, refunds, edits. */
  lookup?: CategoryLookup;
  merchant: string;
  categoryId: string;
  onChange: (id: string) => void;
  /** Changes when the merchant arrived without typing (a scan, a new ledger). */
  settled: unknown;
}) {
  // A category that was already there (a calendar or category shortcut) counts
  // as the person's choice, the same as one they pick here.
  const [chosen, setChosen] = useState(!!categoryId);
  const ours = !!lookup && !chosen && !!categoryId;
  const suggest = (name: string) => {
    if (!lookup || (categoryId && !ours)) return;
    if (chosen) setChosen(false);
    const id = lookup(name)?.categoryId ?? "";
    if (id !== categoryId) onChange(id);
  };
  // Also when the lookup itself changes: Personal's rules can arrive after the
  // merchant was typed, and a rule outranks what history filled in meanwhile.
  useEffect(() => {
    if (!merchant || (categoryId && !ours)) return;
    const id = lookup?.(merchant)?.categoryId;
    if (id && id !== categoryId) onChange(id);
    // Typing already suggests through the field's own change handler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, lookup]);
  const known = ours ? lookup(merchant) : undefined;
  return {
    suggest,
    /** The person chose for themselves; stop treating the value as ours. */
    release: () => setChosen(true),
    /** Why the category is filled in, while it is still our suggestion. */
    filled:
      known?.categoryId === categoryId && known
        ? { source: known.source, merchant: merchant.trim() }
        : undefined,
  };
}
