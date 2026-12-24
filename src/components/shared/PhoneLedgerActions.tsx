"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const SLOT_ID = "phone-ledger-actions";

/** Empty spot beside the phone month picker. The shell owns that row and keeps it
 * on screen while a ledger loads or fails; the ledger fills this in once mounted. */
export function PhoneLedgerActionsSlot() {
  return <div id={SLOT_ID} className="flex shrink-0 items-center gap-1 empty:hidden" />;
}

/** Places a ledger's search and filter icons in the month row, or in place when
 * the shell has no slot, so the controls are never lost. */
export function PhoneLedgerActions({ children }: { children: ReactNode }) {
  const slot = useSyncExternalStore(
    noopSubscribe,
    () => document.getElementById(SLOT_ID),
    () => null,
  );
  return slot ? (
    createPortal(children, slot)
  ) : (
    <div className="flex items-center justify-end gap-1">{children}</div>
  );
}

const noopSubscribe = () => () => {};
