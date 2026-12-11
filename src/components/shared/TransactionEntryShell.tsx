"use client";
import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { useDesktop } from "@/hooks/useDesktop";
import { useTransactionFieldVisibility } from "@/hooks/useTransactionFieldVisibility";
const TransactionProgressHost = createContext<HTMLElement | null>(null);
const TransactionHeaderAction = createContext<HTMLElement | null>(null);
const TransactionDestination = createContext<string | undefined>(undefined);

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
  onClose,
  children,
}: {
  title?: string;
  groupName?: string;
  ledgerSwitcher?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("nav");
  const [progressHost, setProgressHost] = useState<HTMLDivElement | null>(null);
  const [headerHost, setHeaderHost] = useState<HTMLDivElement | null>(null);
  // Desktop lifts the ledger switcher inline beside the title; mobile keeps it as
  // the subtitle under the title. One instance moves between slots (the switcher
  // owns router/popover state, so rendering it twice would be wasteful).
  const desktop = useDesktop();
  return (
    <TransactionDestination.Provider value={groupName}>
      <TransactionProgressHost.Provider value={progressHost}>
        <TransactionHeaderAction.Provider value={headerHost}>
          <Modal
            headerAfter={
              <div ref={setProgressHost} className="transaction-save-progress-host shrink-0" />
            }
            mobileFullScreen
            headerAction={
              <div
                ref={setHeaderHost}
                className="transaction-mobile-header-action min-w-0 max-w-[48%] shrink-0 lg:hidden"
              />
            }
            title={title ?? t("addTransaction")}
            titleAccessory={desktop ? ledgerSwitcher : undefined}
            subtitle={desktop ? undefined : ledgerSwitcher}
            width="var(--transaction-dialog-width, 400px)"
            className="transaction-dialog"
            onClose={onClose}
          >
            {children}
          </Modal>
        </TransactionHeaderAction.Provider>
      </TransactionProgressHost.Provider>
    </TransactionDestination.Provider>
  );
}

/** The cue follows the submit control, even when it is portaled into the header. */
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

/** Shared submit/error placement; adapters retain their independent save logic. */
export function TransactionEntryForm({
  children,
  onSubmit,
  disabled,
  busy,
  error,
  secondaryActions,
  editing = false,
  submitLabel,
}: {
  children: ReactNode;
  onSubmit: () => void;
  disabled: boolean;
  busy: boolean;
  error?: string | null;
  secondaryActions?: ReactNode;
  editing?: boolean;
  /** Richer label for the desktop footer Save (e.g. "Save expense · $42.50").
   * The mobile header Save and all busy/editing states keep the plain label. */
  submitLabel?: ReactNode;
}) {
  const t = useTranslations("addFlow");
  const [attempted, setAttempted] = useState(false);
  const desktop = useDesktop();
  const formId = useId();
  const destinationId = useId();
  const headerHost = useContext(TransactionHeaderAction);
  const progressHost = useContext(TransactionProgressHost);
  const scrollRef = useRef<HTMLDivElement>(null);
  useTransactionFieldVisibility(scrollRef, !desktop);
  const save = (
    <div className="flex min-w-0 max-w-full flex-col gap-1">
      <TransactionSaveDestination id={destinationId} />
      <button
        type="submit"
        form={formId}
        aria-describedby={destinationId}
        disabled={disabled || busy}
        className="transaction-entry-save inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-[10px] bg-primary px-4 text-control font-semibold text-onprimary disabled:opacity-50"
      >
        {busy
          ? t("saving")
          : editing
            ? t("saveChanges")
            : desktop && submitLabel
              ? submitLabel
              : t("save")}
      </button>
    </div>
  );
  const actions = (
    <div className="transaction-entry-actions flex flex-wrap items-end gap-3 border-t border-edge bg-card pt-3">
      {secondaryActions}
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
      {!desktop && headerHost && createPortal(save, headerHost)}
      <form
        aria-busy={busy}
        id={formId}
        className="transaction-entry-form mt-4 space-y-4"
        onInvalidCapture={(event) => {
          event.preventDefault();
          setAttempted(true);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          setAttempted(true);
          if (!busy) onSubmit();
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
          {!desktop &&
            (headerHost
              ? secondaryActions && <div className="flex gap-3">{secondaryActions}</div>
              : actions)}
        </div>
        {desktop && actions}
      </form>
    </TransactionValidationAttempt.Provider>
  );
}
