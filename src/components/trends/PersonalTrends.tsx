"use client";

import { useMemo } from "react";
import { NAV_ICON } from "@/components/shared/nav-icons";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { latestMonthKey } from "@/lib/trends";
import { useStore } from "@/state/store";
import { TrendsPage } from "./TrendsPage";
import { trendsButton } from "./trends-ui";

/** Personal Trends. Its dates belong to Trends and never move the ledger month. */
export function PersonalTrends({
  onImport,
  onAddIncome,
}: {
  onImport?: () => void;
  onAddIncome: () => void;
}) {
  const t = useTranslations("trends");
  const state = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
      recurring: s.recurring,
      period: s.trendPeriod,
      month: s.trendMonthKey,
      side: s.trendSide,
      set: s.set,
    })),
  );
  const { transactions, set } = state;
  const month = useMemo(
    () => state.month || latestMonthKey(transactions),
    [state.month, transactions],
  );
  if (!transactions.length)
    return state.loading ? (
      <SkeletonRows rows={6} />
    ) : (
      <div className="flex flex-col items-center px-6 pb-4 pt-14 text-center lg:pt-24">
        <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-track">
          <NAV_ICON.trends size={26} strokeWidth={1.8} className="text-muted" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[16px] font-semibold text-ink">{t("emptyTitle")}</h2>
        <p className="mt-1 max-w-[380px] text-body text-muted">{t("emptyBody")}</p>
        {onImport && (
          <button type="button" onClick={onImport} className={`${trendsButton} mt-5`}>
            {t("importPast")}
          </button>
        )}
      </div>
    );
  return (
    <TrendsPage
      transactions={transactions}
      categories={state.categories}
      recurring={state.recurring}
      period={state.period}
      month={month}
      side={state.side}
      onAddIncome={onAddIncome}
      onScopeChange={({ period, month: trendMonthKey }) =>
        set({ trendPeriod: period, trendMonthKey })
      }
      onSideChange={(trendSide) => set({ trendSide })}
    />
  );
}
