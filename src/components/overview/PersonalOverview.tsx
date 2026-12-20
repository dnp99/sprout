"use client";
import { useMemo } from "react";
import { Wallet, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { buildBudgetHero } from "@/lib/budget-hero";
import { topRecurringMerchants } from "@/lib/trends";
import { overviewHeroMetrics } from "@/lib/overview-hero-metrics";
import { personalOverviewSummary } from "@/lib/personal-overview";
import { groupToday } from "@/lib/groups/navigation";
import { filterTransactions } from "@/lib/search";
import { PersonalCalendar } from "@/components/shared/PersonalCalendar";
import { BudgetHeroMessage } from "@/components/shared/BudgetRingHero";
import { ActivationChecklist } from "@/components/shared/ActivationChecklist";
import { useActivationItems } from "@/components/shared/useActivationItems";
import { IconAction } from "@/components/ui/IconAction";
import { OverviewDashboard } from "./OverviewDashboard";
import { useHeroDelta, NetCashFlowSub, SavingsRateSub } from "./HeroMetricParts";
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
  const hero = useMemo(
    () => buildBudgetHero(summary, s.recurring, new Date(), fmt.locale),
    [summary, s.recurring, fmt.locale],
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
  // Without a budget the card is only a setup prompt, which shouldn't lead Home.
  const leadBudget = mobile && hero.hasBudget;
  const deltaFor = useHeroDelta();
  const merchants = useMemo(() => topRecurringMerchants(s.transactions, 3), [s.transactions]);
  const uncategorized = filterTransactions(s.transactions, { type: "uncategorized" }).length;
  const budget = () => (mobile ? s.goMobile("budget") : s.set({ webEditBudgetOpen: true }));
  const transactions = () => (mobile ? s.goMobile("history") : s.set({ webView: "transactions" }));
  const explore = () => (mobile ? s.goMobile("trends") : s.set({ webView: "trends" }));
  return (
    <OverviewDashboard
      period={fmt.monthKey(month)}
      loading={s.loading}
      // Frequent spots leads the left stack (above Budget overview), matching
      // the Group ledger's order so both ledgers surface spending habits first.
      frequentSpotsFirst
      leadBudget={leadBudget}
      metricsVariant="hero"
      metrics={[
        {
          label: t("spending"),
          cents: heroMetrics.spendingCents,
          delta: deltaFor(heroMetrics.spendingDeltaPct, true),
          sub: <NetCashFlowSub cents={heroMetrics.netCents} />,
          icon: <Wallet size={16} strokeWidth={2} />,
        },
        {
          label: t("income"),
          cents: heroMetrics.incomeCents,
          tone: "positive",
          delta: deltaFor(heroMetrics.incomeDeltaPct, false),
          sub: <SavingsRateSub pct={heroMetrics.savingsRatePct} />,
          icon: <TrendingUp size={16} strokeWidth={2} />,
        },
      ]}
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
          title={t("budgetOverview")}
          label={live ? h(hero.headlineLabelKey) : t("budgetRemaining")}
          value={live ? hero.headlineValue : fmt.money(summary.safeToSpendCents)}
          budget={summary.budgetCents}
          spent={summary.spentCents}
          configured={hero.hasBudget}
          loading={s.loading}
          lead={leadBudget}
          action={
            leadBudget ? (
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
                className={`dashboard-link ${!hero.hasBudget ? "dashboard-primary bg-primary text-onprimary" : ""}`}
              >
                {hero.hasBudget ? t("editBudget") : t("setBudget")}
              </button>
            )
          }
        >
          {!live && <p className="mt-3 text-meta text-muted">{t("currentBudgetScope")}</p>}
          {hero.hasBudget && live && (
            <div className="mt-3 space-y-2 text-body text-muted">
              <p>
                <BudgetHeroMessage t={h} m={hero.sub} />
              </p>
              <p>
                <BudgetHeroMessage t={h} m={hero.coach.sentence} />
              </p>
              {/* The leading card's daily allowance already says how many days. */}
              {!(leadBudget && hero.sub.key === "subDefault") && (
                <p className="text-meta">{h("daysLeft", { days: hero.daysLeft })}</p>
              )}
              {hero.payday && (
                <div className="rounded-[8px] bg-track p-2 text-body">
                  <BudgetHeroMessage t={h} m={hero.payday.title} /> · {hero.payday.amountLabel}
                  <p className="mt-1 text-meta">
                    <BudgetHeroMessage t={h} m={hero.payday.subtitle} />
                  </p>
                </div>
              )}
            </div>
          )}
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
