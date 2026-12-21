"use client";

import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/Toast";
import { useFormatters } from "@/i18n/useFormatters";
import { formatMoney } from "@/lib/format";
import { resolveViewMonth } from "@/lib/trends";
import type { Category, IncomeSource } from "@/lib/types";
import { useStore } from "@/state/store";
import { BudgetAllocationList } from "./BudgetAllocationList";
import { BudgetAmountInput } from "./BudgetAmountInput";
import { BudgetPlanSummary } from "./BudgetPlanSummary";
import { BudgetSectionHeading } from "./BudgetSectionHeading";
import { ExpectedIncomeSection } from "./ExpectedIncomeSection";
import { useBudgetPlanDraft } from "./useBudgetPlanDraft";

type Confirmation =
  | { type: "discard" }
  | { type: "category"; category: Category }
  | { type: "income"; source: IncomeSource };

/** The Personal budget editor: a centered dialog on desktop, full screen on
 *  phones. Amounts are a draft until Save; deleting is its own confirmed action
 *  and creating a category has its own form, so both take effect immediately. */
export function EditBudgetDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("budget");
  const fmt = useFormatters();
  const { showToast } = useToast();
  const s = useStore(
    useShallow((state) => ({
      locale: state.locale,
      categories: state.categories,
      viewMonthKey: state.viewMonthKey,
      transactions: state.transactions,
      saveBudgetPlan: state.saveBudgetPlan,
      removeCategory: state.removeCategory,
      removeIncomeSource: state.removeIncomeSource,
    })),
  );
  const draft = useBudgetPlanDraft();
  const [managing, setManaging] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const money = (cents: number) => formatMoney(cents, { locale: s.locale });

  /** Every way out (X, scrim, Escape, phone Back) comes through here. */
  function requestClose() {
    if (busy) return;
    if (draft.dirty) setConfirming({ type: "discard" });
    else onClose();
  }

  async function save() {
    if (busy || draft.over || draft.invalid || draft.missingName) return;
    if (!draft.dirty) return onClose();
    setBusy(true);
    try {
      await s.saveBudgetPlan(draft.patch);
      showToast(t("planSaved"));
      onClose();
    } catch {
      showToast(t("planSaveFailed"), "error");
      setBusy(false);
    }
  }

  async function confirm() {
    if (!confirming) return;
    if (confirming.type === "discard") return onClose();
    setBusy(true);
    try {
      if (confirming.type === "category") await s.removeCategory(confirming.category.id);
      // Deleting a source keeps its historical transactions, now unassigned.
      else await s.removeIncomeSource(confirming.source.id);
    } catch (error) {
      showToast(error instanceof Error ? error.message : t("deleteFailed"), "error");
    } finally {
      setConfirming(null);
      setBusy(false);
    }
  }

  const problem = draft.invalid
    ? t("checkAmounts")
    : draft.missingName
      ? t("nameSource")
      : draft.over
        ? t("overBlocksSave")
        : null;

  return (
    <Modal
      title={adding ? t("addCategory") : t("editBudget")}
      subtitle={fmt.monthKey(resolveViewMonth(s.viewMonthKey, s.transactions))}
      onClose={requestClose}
      width={560}
      className="budget-dialog"
      mobileFullScreen
      headerAfter={
        !adding && (
          <div className="budget-plan-bar shrink-0 border-b px-6 py-3">
            <BudgetPlanSummary allocations={draft.categoryCents} limitCents={draft.limitCents} />
          </div>
        )
      }
      footer={
        !adding && (
          <>
            {problem && (
              <p role="alert" className="mb-2 text-label font-medium text-danger">
                {problem}
              </p>
            )}
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy || problem !== null}
              className="min-h-11 w-full rounded-[12px] bg-primary px-4 text-center text-body font-semibold text-onprimary disabled:opacity-50"
            >
              {busy ? t("saving") : t("saveChanges")}
            </button>
          </>
        )
      }
    >
      {adding ? (
        <>
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="-ml-1.5 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 text-label font-semibold text-muted hover:text-ink"
          >
            <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
            {t("backToBudget")}
          </button>
          <AddCategoryForm onDone={() => setAdding(false)} />
        </>
      ) : (
        <div className="flex flex-col gap-5">
          <ExpectedIncomeSection
            draft={draft}
            disabled={busy}
            onDelete={(source) => setConfirming({ type: "income", source })}
          />
          <section>
            <h3 className="mb-1.5 text-label font-semibold text-muted">{t("spendingLimit")}</h3>
            <BudgetAmountInput
              wide
              value={draft.limitText}
              label={t("spendingLimit")}
              disabled={busy}
              onChange={draft.setLimit}
            />
            {draft.limitCents > draft.incomeCents ? (
              <p className="mt-1.5 text-label font-medium text-warning">
                {t("limitAboveIncome", { amount: money(draft.limitCents - draft.incomeCents) })}
              </p>
            ) : draft.limitCents < draft.incomeCents ? (
              <p className="mt-1.5 text-label font-medium text-muted">
                {t("plannedSavings", { amount: money(draft.incomeCents - draft.limitCents) })}
              </p>
            ) : null}
          </section>
          <section>
            <BudgetSectionHeading
              title={t("expenses")}
              managing={managing}
              onManage={s.categories.length ? () => setManaging((value) => !value) : undefined}
              addLabel={t("addCategoryShort")}
              onAdd={() => setAdding(true)}
              disabled={busy}
            />
            <BudgetAllocationList
              categories={s.categories}
              cents={draft.categoryCents}
              text={draft.categoryText}
              onChange={draft.setCategory}
              disabled={busy}
              onDelete={
                managing ? (category) => setConfirming({ type: "category", category }) : undefined
              }
            />
          </section>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          {...(confirming.type === "discard"
            ? {
                title: t("discardTitle"),
                message: t("discardBody"),
                confirmLabel: t("discardConfirm"),
                cancelLabel: t("keepEditing"),
              }
            : {
                title:
                  confirming.type === "category" ? t("deleteCategoryTitle") : t("deleteSource"),
                message:
                  confirming.type === "category"
                    ? t("deleteCategoryBody", { name: confirming.category.name })
                    : t("deleteSourceBody", { name: confirming.source.name }),
                confirmLabel: t("delete"),
                cancelLabel: t("keep"),
                busyLabel: t("deleting"),
              })}
          busy={busy}
          onCancel={() => setConfirming(null)}
          onConfirm={() => void confirm()}
        />
      )}
    </Modal>
  );
}
