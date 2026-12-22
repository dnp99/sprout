"use client";

import { useStore } from "@/state/store";
import { PersonalTrends } from "@/components/trends/PersonalTrends";

export function Trends() {
  const set = useStore((s) => s.set);
  const resetAdd = useStore((s) => s.resetAdd);
  const goMobile = useStore((s) => s.goMobile);
  return (
    <div className="px-4 pt-2">
      <PersonalTrends
        onAddIncome={() => {
          resetAdd();
          set({ addMode: "income" });
          goMobile("add");
        }}
      />
    </div>
  );
}
