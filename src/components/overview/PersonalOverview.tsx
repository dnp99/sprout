"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { overviewHeroMetrics } from "@/lib/overview-hero-metrics";
import { personalOverviewSummary } from "@/lib/personal-overview";
import { groupToday } from "@/lib/groups/navigation";
import { quietMonth } from "@/lib/quiet-month";
import { filterTransactions } from "@/lib/search";
import { PersonalCalendar } from "@/components/shared/PersonalCalendar";
import { ActivationChecklist } from "@/components/shared/ActivationChecklist";
import { useActivationItems } from "@/components/shared/useActivationItems";
import { IconAction } from "@/components/ui/IconAction";
import { useMonthBudget } from "@/hooks/useMonthBudget";
import { useDesktop } from "@/hooks/useDesktop";
import { OverviewDashboard } from "./OverviewDashboard";
import { HomeNote } from "./HomeNote";
import { BudgetOverview } from "./BudgetOverview";
import { BudgetSpendingChart } from "./BudgetSpendingChart";
import { QuietMonthCard } from "./QuietMonthCard";
import { FrequentSpots, useHomeSpots } from "./FrequentSpots";
import { SpendingPreview } from "./SpendingPreview";

/** Responsive shells share Overview period ownership. It reports what
 * happened and never forecasts or suggests a daily amount. */
export function PersonalOverview({ mobile = false }: { mobile?: boolean }) {
  const s = useStore(
    useShallow((s) => ({
      summary: s.summary,
      viewMonthKey: s.viewMonthKey,
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
      set: s.set,
      goMobile: s.goMobile,
      resetAdd: s.resetAdd,
    })),
  );
  const t = useTranslations("dashboard"),
    o = useTranslations("overview"),
    fmt = useFormatters();
  const activation = useActivationItems(mobile);
  const desktop = useDesktop();
  const currentMonth = groupToday().slice(0, 7);
  const month = s.viewMonthKey || currentMonth;
  const { poolCents } = useMonthBudget(month);
  const summary = useMemo(
    () => personalOverviewSummary(s.summary, s.transactions, month, poolCents),
    [s.summary, s.transactions, month, poolCents],
  );
  const heroMetrics = useMemo(
    () =>
      overviewHeroMetrics(
        {
          spendingCents: summary.spentCents,
          incomeCents: summary.incomeCents,
          netCents: summary.savedCents,
        },
        s.transactions,
        month,
      ),
    [summary, s.transactions, month],
  );
  const hasBudget = summary.budgetCents > 0;
  const homeSpots = useHomeSpots(s.transactions, month);
  // The totals can arrive before the records, and a month with either isn't quiet.
  const quiet = useMemo(
    () =>
      s.loading || summary.spentCents || summary.incomeCents
        ? null
        : quietMonth(
            s.transactions.map((row) => row.occurredAt),
            month,
          ),
    [s.loading, summary.spentCents, summary.incomeCents, s.transactions, month],
  );
  const uncategorized = filterTransactions(s.transactions, { type: "uncategorized" }).length;
  const budget = () => (mobile ? s.goMobile("budget") : s.set({ webEditBudgetOpen: true }));
  const transactions = () => (mobile ? s.goMobile("history") : s.set({ webView: "transactions" }));
  const explore = () => (mobile ? s.goMobile("trends") : s.set({ webView: "trends" }));
  return (
    <OverviewDashboard
      quiet={
        quiet && {
          keepBudget: hasBudget,
          keepRecent: quiet.hasEarlier,
          card: (
            <QuietMonthCard
              quiet={quiet}
              month={month}
              onAdd={() => {
                s.resetAdd();
                if (mobile) s.goMobile("add");
                else s.set({ webAddOpen: true });
              }}
              onMonthChange={(viewMonthKey) => s.set({ viewMonthKey })}
            />
          ),
        }
      }
      // The note is about now, so it stays out of other months.
      note={
        month === currentMonth && <HomeNote today={groupToday()} visible={desktop !== mobile} />
      }
      calendar={(renderCards) => (
        <PersonalCalendar
          renderCards={renderCards}
          compact={mobile}
          phone={mobile}
          dashboard
          month={month}
          onMonthChange={(viewMonthKey) => s.set({ viewMonthKey })}
        />
      )}
      budget={
        <BudgetOverview
          title={t("budget")}
          period={mobile ? fmt.monthKey(month) : undefined}
          spent={summary.spentCents}
          budget={summary.budgetCents}
          income={summary.incomeCents}
          configured={hasBudget}
          spendingDeltaPct={heroMetrics.spendingDeltaPct}
          savingsRatePct={heroMetrics.savingsRatePct}
          loading={s.loading}
          chart={
            <BudgetSpendingChart
              records={s.transactions}
              month={month}
              budget={hasBudget ? summary.budgetCents : null}
            />
          }
          action={
            hasBudget ? (
              <IconAction
                action="edit"
                label={t("editBudget")}
                onClick={budget}
                className="-my-3 -mr-3 rounded-[10px] text-primary hover:bg-primary-soft"
              />
            ) : (
              <button
                type="button"
                onClick={budget}
                className="dashboard-link dashboard-primary bg-primary text-onprimary"
              >
                {t("setBudget")}
              </button>
            )
          }
        />
      }
      merchants={
        <FrequentSpots
          home={homeSpots}
          month={month}
          loading={s.loading}
          onSeeAll={() => {
            // Trends remembers its side, and places are not listed under income.
            s.set({ trendSide: "both" });
            explore();
          }}
        />
      }
      insights={
        <SpendingPreview
          transactions={s.transactions}
          categories={s.categories}
          month={month}
          loading={s.loading}
          onExplore={explore}
        />
      }
      actions={
        <>
          {!s.loading && uncategorized > 0 && (
            <button
              type="button"
              className="dashboard-link"
              onClick={() => {
                s.set(
                  mobile
                    ? { txnQuickType: "uncategorized", txnCategory: "all" }
                    : {
                        webTxnType: "all",
                        txnQuickType: "uncategorized",
                        // The count beside this covers every month.
                        webTxnSelectedMonth: false,
                      },
                );
                transactions();
              }}
            >
              {o("needCategory", { count: uncategorized })} · {o("review")}
            </button>
          )}
          {!s.loading && (
            <ActivationChecklist items={activation} subtitle={t("setupHint")} compact />
          )}
        </>
      }
    />
  );
}
