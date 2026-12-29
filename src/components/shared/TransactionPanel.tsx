"use client";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TransactionDestination, TransactionProgressHost } from "./TransactionEntryShell";

const DIALOGS = '[role="dialog"], [role="alertdialog"]';

/** One record beside the desktop list, in either ledger: the same form as the dialog,
 * with the list still in reach. Up and down step through the listed records. */
export function TransactionPanel({
  title,
  recordId,
  groupName,
  previous,
  next,
  onOpen,
  onClose,
  leaving,
  onDiscard,
  onKeep,
  children,
}: {
  title: string;
  recordId: string;
  groupName?: string;
  previous?: string;
  next?: string;
  onOpen: (id: string) => void;
  onClose: () => void;
  /** Unsaved changes are in the way of the record or the close that was asked for. */
  leaving: boolean;
  onDiscard: () => void;
  onKeep: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("recordPanel");
  const ref = useRef<HTMLElement>(null);
  const [progressHost, setProgressHost] = useState<HTMLDivElement | null>(null);
  // Opening from a row brings the keyboard here; stepping keeps it on the step button.
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
  }, [recordId]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Menus opened from the panel close themselves first, and the list keeps its own Escape.
      if (document.querySelector(DIALOGS) || !ref.current?.contains(document.activeElement)) return;
      if (ref.current.querySelector('[aria-expanded="true"][aria-haspopup]')) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onClose]);
  const step = (label: string, Icon: typeof ChevronUp, id?: string) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      // Not `disabled`: that would drop the keyboard's place at the ends of the list.
      aria-disabled={!id}
      onClick={() => id && onOpen(id)}
      className={`flex h-11 w-9 flex-none items-center justify-center rounded-lg text-muted ${id ? "hover:bg-card hover:text-ink" : "opacity-40"}`}
    >
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
    </button>
  );
  return (
    <TransactionDestination.Provider value={groupName}>
      <TransactionProgressHost.Provider value={progressHost}>
        <aside
          ref={ref}
          tabIndex={-1}
          aria-label={title}
          data-record-panel
          className="transaction-dialog transaction-panel flex max-h-full min-h-0 w-[380px] flex-none flex-col self-start overflow-hidden rounded-[14px] border border-edge bg-card outline-none"
        >
          <header className="modal-header flex shrink-0 items-center bg-track py-1 pl-4 pr-1.5">
            <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{title}</h2>
            {step(t("previous"), ChevronUp, previous)}
            {step(t("next"), ChevronDown, next)}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              title={t("close")}
              className="flex h-11 w-9 flex-none items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </header>
          <div ref={setProgressHost} className="transaction-save-progress-host shrink-0" />
          <div className="modal-body no-scrollbar min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
            {children}
          </div>
        </aside>
        {leaving && (
          <ConfirmDialog
            title={t("discardTitle")}
            message={t("discardBody")}
            confirmLabel={t("discard")}
            cancelLabel={t("keepEditing")}
            onConfirm={onDiscard}
            onCancel={onKeep}
          />
        )}
      </TransactionProgressHost.Provider>
    </TransactionDestination.Provider>
  );
}
