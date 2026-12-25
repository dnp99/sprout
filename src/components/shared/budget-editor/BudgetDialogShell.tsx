"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/overlays";
import { BudgetPlanSummary } from "./BudgetPlanSummary";

/** The frame both budget editors share: pinned summary and Save, full screen on
 *  phones, and a question before unsaved amounts are dropped. */
export function BudgetDialogShell({
  title,
  month,
  allocations,
  limitCents,
  problem,
  dirty,
  busy,
  onSave,
  onClose,
  hideBars = false,
  children,
}: {
  title: string;
  month: string;
  allocations: Record<string, number>;
  limitCents: number;
  /** Why Save is blocked, or null. */
  problem: string | null;
  dirty: boolean;
  busy: boolean;
  onSave: () => void;
  onClose: () => void;
  /** Hide summary and Save while a nested form is showing. */
  hideBars?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("budget");
  const [discarding, setDiscarding] = useState(false);
  return (
    <Modal
      title={title}
      subtitle={month}
      // Every way out (X, scrim, Escape, phone Back) comes through here.
      onClose={() => {
        if (busy) return;
        if (dirty) setDiscarding(true);
        else onClose();
      }}
      width={560}
      className="budget-dialog"
      mobileFullScreen
      headerAfter={
        !hideBars && (
          <div className="budget-plan-bar shrink-0 border-b px-6 py-3">
            <BudgetPlanSummary allocations={allocations} limitCents={limitCents} />
          </div>
        )
      }
      footer={
        !hideBars && (
          <>
            {problem && (
              <p role="alert" className="mb-2 text-label font-medium text-danger">
                {problem}
              </p>
            )}
            <button
              type="button"
              onClick={() => (dirty ? onSave() : onClose())}
              disabled={busy || problem !== null}
              className="action-button min-h-11 w-full rounded-[12px] bg-primary px-4 text-center text-body font-semibold text-onprimary disabled:opacity-50"
            >
              {busy ? t("saving") : t("saveChanges")}
            </button>
          </>
        )
      }
    >
      {children}
      {discarding && (
        <ConfirmDialog
          title={t("discardTitle")}
          message={t("discardBody")}
          confirmLabel={t("discardConfirm")}
          cancelLabel={t("keepEditing")}
          onCancel={() => setDiscarding(false)}
          onConfirm={onClose}
        />
      )}
    </Modal>
  );
}
