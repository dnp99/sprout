"use client";

import { PersonalTrends } from "@/components/trends/PersonalTrends";
import { useStore } from "@/state/store";

export function Trends() {
  const set = useStore((s) => s.set);
  const resetAdd = useStore((s) => s.resetAdd);
  return (
    <div className="pt-4">
      <PersonalTrends
        onImport={() => set({ webView: "import" })}
        onAddIncome={() => {
          resetAdd();
          set({ addMode: "income", webAddOpen: true });
        }}
      />
    </div>
  );
}
