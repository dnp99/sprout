"use client";

import { cozyPanelSurface } from "@/lib/appearance/workspace";

import { Plus, Target } from "lucide-react";
import { useState } from "react";
import { EditGoalForm } from "@/components/shared/EditGoalForm";
import { RoundupSweepCard } from "@/components/shared/RoundupSweepCard";
import { GoalCard } from "@/components/ui/GoalCard";
import { Modal } from "@/components/ui/overlays";
import type { Goal } from "@/lib/types";
import { useLedgerFeatures } from "@/components/shared/LedgerFeatures";
import { useStore } from "@/state/store";
import { useTranslations } from "next-intl";

export function Goals({ personalMobile = false }: { personalMobile?: boolean } = {}) {
  const { goals } = useLedgerFeatures();
  const t = useTranslations("goals");
  // Editing an existing goal is local; creating a new one is driven by a store
  // flag so the mobile Budget/Goals header can open the composer from outside.
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const composing = useStore((s) => s.goalComposerOpen);
  const set = useStore((s) => s.set);
  const openNew = () => set({ goalComposerOpen: true });
  const close = () => {
    setEditingGoal(null);
    if (composing) set({ goalComposerOpen: false });
  };
  // null = closed, "new" = create, Goal = edit that goal.
  const editing: Goal | "new" | null = editingGoal ?? (composing ? "new" : null);

  return (
    <>
      {editing && (
        <Modal title={editing === "new" ? t("newGoalModal") : t("editGoalModal")} onClose={close}>
          <div className="mt-4">
            <EditGoalForm goal={editing === "new" ? undefined : editing} onDone={close} />
          </div>
        </Modal>
      )}

      <div className="mt-4">
        {/* The empty state owns its creation CTA. Once a goal exists, this
            compact action remains available for adding another. */}
        {goals.length > 0 && !personalMobile && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNew}
              className="flex min-h-11 items-center gap-1.5 rounded-[9px] bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-onprimary"
            >
              <Plus size={14} strokeWidth={2.6} />
              {t("newGoal")}
            </button>
          </div>
        )}

        {goals.length === 0 ? (
          <EmptyGoals onCreate={openNew} />
        ) : (
          <>
            <RoundupSweepCard className="mt-4" />
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {goals.map((goal, index) => (
                <GoalCard
                  key={goal.id}
                  surface={cozyPanelSurface(index)}
                  goal={goal}
                  onClick={() => setEditingGoal(goal)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Centered empty state matching the "Goals — empty" design screen. */
function EmptyGoals({ onCreate }: { onCreate: () => void }) {
  const t = useTranslations("goals");
  return (
    <div className="mt-6 flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-track">
        <Target size={30} strokeWidth={1.7} className="text-muted" />
      </span>
      <div className="mt-[18px] text-[18px] font-bold text-ink">{t("emptyTitle")}</div>
      <div className="mt-[7px] max-w-[380px] text-[13.5px] font-medium leading-[1.55] text-muted">
        {t("emptyBodyWeb")}
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="mt-5 rounded-[10px] bg-primary px-5 py-[11px] text-[13px] font-semibold text-onprimary"
      >
        {t("createGoal")}
      </button>
    </div>
  );
}
