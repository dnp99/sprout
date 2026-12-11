"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useStore } from "@/state/store";
import { CashFlowMonthStepper } from "./CashFlowMonthStepper";
import { PersonalSpendingPeriodControls } from "./SpendingPeriodControls";

export type TrendsMode = "cashflow" | "spending";

/** A shared toolbar preserves control order while each ledger owns its dates. */
export function TrendsToolbar({
  mode,
  onModeChange,
  dateControls,
}: {
  mode: TrendsMode;
  onModeChange: (mode: TrendsMode) => void;
  dateControls: ReactNode;
}) {
  const t = useTranslations("trends");
  const group = useTranslations("groupTrends");
  return (
    <div className="trends-toolbar flex min-w-0 flex-col items-start gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
      <SegmentedControl
        value={mode}
        onChange={onModeChange}
        label={group("reportMode")}
        options={[
          { value: "cashflow", label: t("cashflow") },
          { value: "spending", label: t("spending") },
        ]}
        shape="rounded"
        size="compact"
        className="w-full lg:w-auto"
      />
      <div className="trends-toolbar-dates w-full min-w-0 lg:ml-auto lg:w-auto lg:max-w-full">
        {dateControls}
      </div>
    </div>
  );
}

/** Cash flow and Spending keep their existing independent Personal anchors. */
export function PersonalTrendsToolbar({ compact = false }: { compact?: boolean }) {
  const { mode, set } = useStore(useShallow((s) => ({ mode: s.trendView, set: s.set })));
  return (
    <TrendsToolbar
      mode={mode}
      onModeChange={(trendView) => set({ trendView })}
      dateControls={
        mode === "cashflow" ? (
          <CashFlowMonthStepper compact={compact} fullWidth />
        ) : (
          <PersonalSpendingPeriodControls />
        )
      }
    />
  );
}
