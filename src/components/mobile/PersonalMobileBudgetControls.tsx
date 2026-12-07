"use client";

import { useShallow } from "zustand/react/shallow";
import { MobileBudgetControls } from "@/components/shared/MobileBudgetControls";
import { currentMonthKey, resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";

/** The shared picker uses the same month as the Personal budget summary. */
export function PersonalMobileBudgetControls({ active }: { active: "budget" | "goals" }) {
  const { month, set, goMobile } = useStore(
    useShallow((s) => ({
      month: resolveViewMonth(s.viewMonthKey, s.transactions),
      set: s.set,
      goMobile: s.goMobile,
    })),
  );

  return (
    <div className={active === "budget" ? "px-4 pb-2.5" : "px-4"}>
      <MobileBudgetControls
        active={active}
        month={month}
        nextDisabled={month >= currentMonthKey()}
        onMonthChange={(value) => set({ viewMonthKey: value })}
        onSectionChange={(value) => goMobile(value === "goals" ? "goals" : "categories")}
      />
    </div>
  );
}
