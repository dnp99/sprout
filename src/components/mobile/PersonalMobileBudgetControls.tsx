"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { MobileBudgetControls } from "@/components/shared/MobileBudgetControls";
import { currentMonthKey, resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";

/** The shared picker uses the same month as the Personal budget summary. */
export function PersonalMobileBudgetControls({ active }: { active: "budget" | "goals" }) {
  const goals = useTranslations("goals");
  const { month, set, goMobile } = useStore(
    useShallow((s) => ({
      month: resolveViewMonth(s.viewMonthKey, s.transactions),
      set: s.set,
      goMobile: s.goMobile,
    })),
  );

  return (
    <div className="px-4 pb-2.5">
      <MobileBudgetControls
        active={active}
        month={month}
        nextDisabled={month >= currentMonthKey()}
        onMonthChange={(value) => set({ viewMonthKey: value })}
        onSectionChange={(value) => goMobile(value === "goals" ? "goals" : "categories")}
        goalsAction={
          <button
            type="button"
            onClick={() => set({ goalComposerOpen: true })}
            className="flex min-h-11 items-center gap-1.5 rounded-pill bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-onprimary"
          >
            <Plus size={14} strokeWidth={2.6} />
            {goals("newGoal")}
          </button>
        }
      />
    </div>
  );
}
