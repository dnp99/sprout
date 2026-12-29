"use client";
import { useEffect, useState } from "react";

/** What was open when a row led to another page, for Back to restore once. */
let left: { ledger: string; choices: Record<string, boolean> } | null = null;

/** Sections and families opened or closed by hand. The page starts from its defaults each
 *  time it opens, except on the way back from a category. Pass `ledger` only where rows
 *  lead to another page. */
export function useOpenSections(ledger?: string) {
  const [choices, setChoices] = useState<Record<string, boolean>>(() =>
    ledger && left?.ledger === ledger ? left.choices : {},
  );
  useEffect(() => {
    left = null;
  }, []);
  return {
    isOpen: (id: string, start: boolean) => choices[id] ?? start,
    setOpen: (id: string, open: boolean) => setChoices((current) => ({ ...current, [id]: open })),
    /** Call as a row opens its page. */
    leave: () => {
      if (ledger) left = { ledger, choices };
    },
  };
}
