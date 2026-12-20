"use client";

import { useEffect, useState } from "react";

/** Fills the category a place had last time. It only ever touches an empty
 * category or one it filled itself, so a person's own choice always stands. */
export function useMerchantCategory({
  lookup,
  merchant,
  categoryId,
  onChange,
  settled,
}: {
  /** Omitted where suggestions don't apply: desktop, income, refunds, edits. */
  lookup?: (merchant: string) => string | undefined;
  merchant: string;
  categoryId: string;
  onChange: (id: string) => void;
  /** Changes when the merchant arrived without typing (a scan, a new ledger). */
  settled: unknown;
}) {
  // A category that was already there (a calendar or category shortcut) counts
  // as the person's choice, the same as one they pick here.
  const [chosen, setChosen] = useState(!!categoryId);
  const ours = !!lookup && !chosen && !!categoryId && lookup(merchant) === categoryId;
  const suggest = (name: string) => {
    if (!lookup || (categoryId && !ours)) return;
    if (chosen) setChosen(false);
    const id = lookup(name) ?? "";
    if (id !== categoryId) onChange(id);
  };
  useEffect(() => {
    const id = !categoryId && merchant ? lookup?.(merchant) : undefined;
    if (id) onChange(id);
    // Typing already suggests through the field's own change handler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);
  return {
    suggest,
    /** The person chose for themselves; stop treating the value as ours. */
    release: () => setChosen(true),
    filledFrom: ours ? merchant.trim() : undefined,
  };
}
