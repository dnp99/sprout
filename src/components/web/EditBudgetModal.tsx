"use client";

import { EditBudgetDialog } from "@/components/shared/budget-editor/EditBudgetDialog";
import { useStore } from "@/state/store";

/** App-level "Edit budget" modal, controlled by the global `webEditBudgetOpen`
 *  flag so any view can open it — the Budget tab, the Home activation checklist,
 *  and the empty safe-to-spend tile all just flip the flag. */
export function EditBudgetModal() {
  const set = useStore((s) => s.set);
  return (
    <EditBudgetDialog onClose={() => set({ webEditBudgetOpen: false, budgetFocusId: null })} />
  );
}
