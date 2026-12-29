"use client";
import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { useDesktop } from "@/hooks/useDesktop";
import {
  revealTransactionField,
  useTransactionFieldVisibility,
} from "@/hooks/useTransactionFieldVisibility";
export const TransactionProgressHost = createContext<HTMLElement | null>(null);
export const TransactionDestination = createContext<string | undefined>(undefined);

export const TransactionValidationAttempt = createContext(false);

/** Labels, field boundaries and touch targets are shared across both adapters. */
export function TransactionField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-[12px] font-semibold text-muted">
      <span>
        {label}
        {required && (
          <span aria-hidden="true" className="text-danger">
            {" "}
            *
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

/** A single modal geometry and focus boundary for Personal and Group entry. */
export function TransactionDialog({
  title,
  groupName,
  ledgerSwitcher,
  steady = Boolean(ledgerSwitcher),
  onClose,
  children,
}: {
  title?: string;
  groupName?: string;
  ledgerSwitcher?: ReactNode;
  /** One desktop height, for dialogs whose ledger can change while they are open. */
  steady?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("nav");
  const [progressHost, setProgressHost] = useState<HTMLDivElement | null>(null);
  // Desktop puts the ledger switcher beside the title; phones put it at the end
  // of the same row, so the header stays one line above the keyboard. One instance moves between slots (the switcher
  // owns router/popover state, so rendering it twice would be wasteful).
  const desktop = useDesktop();
  return (
    <TransactionDestination.Provider value={groupName}>
      <TransactionProgressHost.Provider value={progressHost}>
        <Modal
          headerAfter={
            <div ref={setProgressHost} className="transaction-save-progress-host shrink-0" />
          }
          mobileFullScreen
          headerAction={
            !desktop &&
            ledgerSwitcher && (
              <div className="flex min-w-0 max-w-[44%] shrink-0 justify-end">{ledgerSwitcher}</div>
            )
          }
          title={title ?? t("addTransaction")}
          titleAccessory={desktop ? ledgerSwitcher : undefined}
          width="var(--transaction-dialog-width, 400px)"
          className={`transaction-dialog ${steady ? "transaction-dialog-steady" : ""}`}
          onClose={onClose}
        >
          {children}
        </Modal>
      </TransactionProgressHost.Provider>
    </TransactionDestination.Provider>
  );
}

/** Names the destination for the submit control beside it. */
export function TransactionSaveDestination({ id }: { id: string }) {
  const groupName = useContext(TransactionDestination);
  const groups = useTranslations("groups");
  const t = useTranslations("addFlow");
  const label = t("savesTo", { name: groupName ?? groups("personal") });

  // Kept for screen readers (the Save button's aria-describedby) but hidden: the
  // ledger switcher already names — and now shows the emoji of — the destination.
  return (
    <p id={id} className="sr-only">
      {label}
    </p>
  );
}

/** Split problems have no single field, so their message stands in for one. */
function focusFirstProblem(region: HTMLElement | null) {
  const problem = region?.querySelector<HTMLElement>(
    '[aria-invalid="true"]:not([aria-hidden="true"]), [role="alert"]',
  );
  if (!region || !problem) return;
  problem.focus({ preventScroll: true });
  revealTransactionField(region, problem);
}

/** Shared submit/error placement; adapters retain their independent save logic. */
export function TransactionEntryForm({
  children,
  onSubmit,
  disabled = false,
  incomplete = false,
  busy,
  error,
  secondaryActions,
  editing = false,
  submitLabel,
}: {
  children: ReactNode;
  onSubmit: () => void;
  /** Saving can't happen right now (archived, scanning, note too long, nothing changed). */
  disabled?: boolean;
  /** Something required is missing. Desktop disables Save; phones keep it
   * tappable and take the person to the first field that needs them. */
  incomplete?: boolean;
  busy: boolean;
  error?: string | null;
  secondaryActions?: ReactNode;
  editing?: boolean;
  /** Richer Save label (e.g. "Save expense · $42.50"). Busy and editing states
   * keep their plain labels. */
  submitLabel?: ReactNode;
}) {
  const t = useTranslations("addFlow");
  const [attempted, setAttempted] = useState(false);
  const desktop = useDesktop();
  const formId = useId();
  const destinationId = useId();
  const progressHost = useContext(TransactionProgressHost);
  const scrollRef = useRef<HTMLDivElement>(null);
  useTransactionFieldVisibility(scrollRef, !desktop);
  const save = (
    <div className={`flex min-w-0 max-w-full flex-col gap-1 ${desktop ? "" : "w-full"}`}>
      <TransactionSaveDestination id={destinationId} />
      <button
        type="submit"
        form={formId}
        aria-describedby={destinationId}
        disabled={disabled || busy || (desktop && incomplete)}
        className={`action-button transaction-entry-save inline-flex min-h-11 items-center justify-center gap-2 ${desktop ? "self-center" : "w-full"} rounded-[10px] bg-primary px-4 text-control font-semibold text-onprimary disabled:opacity-50`}
      >
        {busy ? t("saving") : editing ? t("saveChanges") : (submitLabel ?? t("save"))}
      </button>
    </div>
  );
  const actions = (
    <div className="transaction-entry-actions flex flex-wrap items-end gap-3 border-t border-edge bg-card pt-3">
      {desktop && secondaryActions}
      {save}
    </div>
  );
  return (
    <TransactionValidationAttempt.Provider value={attempted}>
      {busy &&
        progressHost &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="transaction-save-progress relative h-1 overflow-hidden bg-track"
          >
            <span className="sr-only">{t("saving")}</span>
            <span
              aria-hidden="true"
              className="transaction-save-progress-bar absolute inset-y-0 w-1/3 rounded-full bg-primary"
            />
          </div>,
          progressHost,
        )}
      <form
        aria-busy={busy}
        id={formId}
        className="transaction-entry-form mt-4 space-y-4"
        // Phones check through `incomplete` so every gap shows its themed message.
        noValidate={!desktop}
        onInvalidCapture={(event) => {
          event.preventDefault();
          setAttempted(true);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          // Flushed so the messages exist before focus moves, still inside the tap:
          // iOS opens the keyboard only for focus made during the gesture.
          flushSync(() => setAttempted(true));
          if (busy) return;
          if (!desktop && incomplete) return focusFirstProblem(scrollRef.current);
          if (desktop || !disabled) onSubmit();
        }}
      >
        <div
          inert={busy}
          ref={scrollRef}
          className="transaction-entry-scroll no-scrollbar space-y-4"
        >
          {children}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          {!desktop && secondaryActions && (
            <div className="lesser-actions flex gap-3">{secondaryActions}</div>
          )}
        </div>
        {actions}
      </form>
    </TransactionValidationAttempt.Provider>
  );
}
