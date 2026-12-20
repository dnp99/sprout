"use client";
import { useMemo } from "react";
import { PieChart, HandCoins } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { useFormatters } from "@/i18n/useFormatters";
import { groupTrendSource } from "@/lib/groups/trend-source";
import { topRecurringMerchants } from "@/lib/trends";
import { overviewHeroMetrics } from "@/lib/overview-hero-metrics";
import { memberMonthlyShareCents } from "@/lib/groups/split-breakdown";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { OverviewDashboard } from "@/components/overview/OverviewDashboard";
import { BudgetOverview } from "@/components/overview/BudgetOverview";
import { BudgetSpendingChart } from "@/components/overview/BudgetSpendingChart";
import { FrequentSpots } from "@/components/overview/FrequentSpots";
import { SpendingPreview } from "@/components/overview/SpendingPreview";
import { GroupCalendar } from "./GroupCalendar";

/** Authorized Group snapshots own all values. Never substitute Personal budget
 * guidance or a paginated ledger slice for household totals/history. */
export function GroupOverview({
  data,
  month,
  onMonthChange,
  loading,
  busy,
  onEdit,
  onViewAll,
  onExplore,
  onBudget,
  onSettle,
}: {
  data: GroupSnapshot;
  month: string;
  onMonthChange: (month: string) => void;
  loading: boolean;
  busy: boolean;
  onEdit: (entry: GroupEntry) => void;
  onViewAll: () => void;
  onExplore: () => void;
  onBudget: () => void;
  onSettle: () => void;
}) {
  const t = useTranslations("dashboard"),
    g = useTranslations("groups"),
    fmt = useFormatters();
  const phone = !useDesktop();
  const source = useMemo(
    () =>
      groupTrendSource(data, { sharedFunds: g("sharedFunds"), uncategorized: g("uncategorized") }),
    [data, g],
  );
  const merchants = useMemo(
    () => topRecurringMerchants(source.transactions, 3),
    [source.transactions],
  );
  const { spendingCents, incomeCents } = data.summary;
  // The snapshot owns this month's totals; history is used only for last month's.
  const totals = useMemo(
    () =>
      overviewHeroMetrics(
        { spendingCents, incomeCents, netCents: incomeCents - spendingCents },
        source.transactions,
        month,
      ),
    [spendingCents, incomeCents, source.transactions, month],
  );
  // Effective share of the signed-in member: saved splits where settled, otherwise
  // the rule-based estimate (e.g. a 50% category split halves what they paid).
  const yourShareCents = useMemo(
    () =>
      memberMonthlyShareCents(data, data.reportEntries ?? data.entries, month, data.group.memberId),
    [data, month],
  );
  // Name the signed-in member on their own two cards; fall back to the generic
  // "Your"/"You" labels if their name is somehow unavailable.
  const memberName = data.members.find((member) => member.id === data.group.memberId)?.name;
  return (
    <OverviewDashboard
      loading={loading}
      metrics={
        phone
          ? [
              // The viewer's split-adjusted cost and what they actually fronted. Both are
              // computed server-side for the signed-in member (see monthlySummary).
              {
                label: memberName ? g("memberShare", { name: memberName }) : g("yourShare"),
                cents: yourShareCents,
                icon: <PieChart size={16} strokeWidth={2} />,
              },
              {
                label: memberName ? g("memberPaid", { name: memberName }) : g("youPaid"),
                cents: data.summary.youPaidCents,
                icon: <HandCoins size={16} strokeWidth={2} />,
              },
            ]
          : undefined
      }
      calendar={(renderCards) => (
        <GroupCalendar
          renderCards={renderCards}
          data={data}
          month={month}
          onMonthChange={onMonthChange}
          onEdit={onEdit}
          onViewAll={onViewAll}
          loading={loading}
          busy={busy}
          dashboard
          phone={phone}
        />
      )}
      budget={
        <BudgetOverview
          title={t("sharedBudget")}
          period={phone ? fmt.monthKey(month) : undefined}
          spent={spendingCents}
          budget={data.budget.poolCents}
          income={incomeCents}
          configured={data.budget.exists}
          spendingDeltaPct={source.loading ? null : totals.spendingDeltaPct}
          savingsRatePct={totals.savingsRatePct}
          loading={loading}
          chart={
            phone || source.loading ? undefined : (
              <BudgetSpendingChart
                records={source.transactions}
                month={month}
                budget={data.budget.exists ? data.budget.poolCents : null}
              />
            )
          }
          footer={
            phone ? undefined : (
              // This month only. The all-time balance stays in Split & settle, so
              // the difference between these two is never shown as money owed.
              <div className="budget-member">
                <dl>
                  <div>
                    <dt className="text-label text-muted">{t("yourShare")}</dt>
                    <dd>{fmt.money(yourShareCents)}</dd>
                  </div>
                  <div>
                    <dt className="text-label text-muted">{g("youPaid")}</dt>
                    <dd>{fmt.money(data.summary.youPaidCents)}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={onSettle}
                  disabled={busy}
                  className="dashboard-text-link"
                >
                  {g("settlements")}
                </button>
              </div>
            )
          }
          action={
            <button
              type="button"
              onClick={onBudget}
              disabled={busy}
              className={phone ? "dashboard-link" : "dashboard-text-link"}
            >
              {t("viewBudget")}
            </button>
          }
        />
      }
      merchants={
        <FrequentSpots rows={merchants} loading={loading || source.loading} onOpen={onViewAll} />
      }
      insights={
        <SpendingPreview
          transactions={source.transactions}
          categories={source.categories}
          month={month}
          loading={loading || source.loading}
          onExplore={onExplore}
          phone={phone}
        />
      }
      actions={
        phone && (
          <>
            <button type="button" onClick={onViewAll} className="dashboard-link">
              {t("viewTransactions")}
            </button>
            <button type="button" onClick={onBudget} className="dashboard-link">
              {t("viewBudget")}
            </button>
          </>
        )
      }
    />
  );
}
