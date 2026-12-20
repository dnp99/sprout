"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { budgetGuidance } from "@/lib/budget-guidance";
import { topRecurringMerchants } from "@/lib/trends";
import { overviewHeroMetrics } from "@/lib/overview-hero-metrics";
import { personalOverviewSummary } from "@/lib/personal-overview";
import { groupToday } from "@/lib/groups/navigation";
import { filterTransactions } from "@/lib/search";
import { PersonalCalendar } from "@/components/shared/PersonalCalendar";
import { ActivationChecklist } from "@/components/shared/ActivationChecklist";
import { useActivationItems } from "@/components/shared/useActivationItems";
import { IconAction } from "@/components/ui/IconAction";
import { OverviewDashboard } from "./OverviewDashboard";
import { BudgetOverview } from "./BudgetOverview";
import { FrequentSpots } from "./FrequentSpots";
import { SpendingPreview } from "./SpendingPreview";

/** Responsive shells share Overview period ownership. Current-month guidance
 * stays live; other months use existing totals without forward-looking coaching. */
export function PersonalOverview({ mobile = false }: { mobile?: boolean }) {
  const s = useStore(
    useShallow((s) => ({
      summary: s.summary,
      viewMonthKey: s.viewMonthKey,
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
      recurring: s.recurring,
      set: s.set,
      goMobile: s.goMobile,
    })),
  );
  const t = useTranslations("dashboard"),
    h = useTranslations("hero"),
    o = useTranslations("overview"),
    fmt = useFormatters();
  const activation = useActivationItems(mobile);
  const currentMonth = groupToday().slice(0, 7);
  const month = s.viewMonthKey || currentMonth;
  const { summary, live } = useMemo(
    () => personalOverviewSummary(s.summary, s.transactions, month),
    [s.summary, s.transactions, month],
  );
  const guidance = useMemo(
    () => (live ? budgetGuidance(summary, s.recurring, new Date(), fmt.locale) : []),
    [live, summary, s.recurring, fmt.locale],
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
  const merchants = useMemo(() => topRecurringMerchants(s.transactions, 3), [s.transactions]);
  const uncategorized = filterTransactions(s.transactions, { type: "uncategorized" }).length;
  const budget = () => (mobile ? s.goMobile("budget") : s.set({ webEditBudgetOpen: true }));
  const transactions = () => (mobile ? s.goMobile("history") : s.set({ webView: "transactions" }));
  const explore = () => (mobile ? s.goMobile("trends") : s.set({ webView: "trends" }));
  return (
    <OverviewDashboard
      loading={s.loading}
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
          period={fmt.monthKey(month)}
          spent={summary.spentCents}
          budget={summary.budgetCents}
          income={summary.incomeCents}
          configured={hasBudget}
          spendingDeltaPct={heroMetrics.spendingDeltaPct}
          savingsRatePct={heroMetrics.savingsRatePct}
          note={live ? undefined : t("currentBudgetScope")}
          loading={s.loading}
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
        >
          {guidance.map(({ key, params }) => (
            <p key={key}>
              {h.rich(key as Parameters<typeof h.rich>[0], {
                ...params,
                b: (chunks) => <span className="font-semibold text-ink">{chunks}</span>,
              })}
            </p>
          ))}
        </BudgetOverview>
      }
      merchants={<FrequentSpots rows={merchants} loading={s.loading} onOpen={transactions} />}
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
                    : { webTxnType: "all", txnQuickType: "uncategorized" },
                );
                transactions();
              }}
            >
              {o("needCategory", { count: uncategorized })} · {o("review")}
            </button>
          )}
          <button type="button" onClick={transactions} className="dashboard-link">
            {t("viewTransactions")}
          </button>
          {!s.loading && <ActivationChecklist items={activation} subtitle={t("setupHint")} />}
        </>
      }
    />
  );
}
