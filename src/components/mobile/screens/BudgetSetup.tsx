"use client";

import { EditBudgetDialog } from "@/components/shared/budget-editor/EditBudgetDialog";
import { useStore } from "@/state/store";

/** Phone "Edit budget": the shared editor, full screen over the Budget tab like
 *  the other phone editors. Covering the tab bar means every exit goes through
 *  the dialog, which asks before dropping unsaved amounts. */
export function BudgetSetup() {
  const goMobile = useStore((s) => s.goMobile);
  const set = useStore((s) => s.set);
  return (
    <EditBudgetDialog
      onClose={() => {
        set({ budgetFocusId: null });
        goMobile("categories");
      }}
    />
  );
}
