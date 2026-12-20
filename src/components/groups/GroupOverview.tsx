"use client";
import { useMemo } from "react";
import { Wallet, TrendingUp, PieChart, HandCoins } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { useFormatters } from "@/i18n/useFormatters";
import { groupTrendSource } from "@/lib/groups/trend-source";
import { topRecurringMerchants } from "@/lib/trends";
import { memberMonthlyShareCents } from "@/lib/groups/split-breakdown";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { OverviewDashboard } from "@/components/overview/OverviewDashboard";
import { BudgetOverview } from "@/components/overview/BudgetOverview";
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
}) {
  const t = useTranslations("dashboard"),
    g = useTranslations("groups"),
    fmt = useFormatters();
  const phone = !useDesktop();
  const leadBudget = phone && data.budget.exists;
  const source = useMemo(
    () =>
      groupTrendSource(data, { sharedFunds: g("sharedFunds"), uncategorized: g("uncategorized") }),
    [data, g],
  );
  const merchants = useMemo(
    () => topRecurringMerchants(source.transactions, 3),
    [source.transactions],
  );
  const remaining = data.budget.poolCents - data.summary.spendingCents;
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
      period={fmt.monthKey(month)}
      frequentSpotsFirst
      leadBudget={leadBudget}
      loading={loading}
      metrics={[
        {
          label: g("householdSpending"),
          cents: data.summary.spendingCents,
          icon: <Wallet size={16} strokeWidth={2} />,
        },
        {
          label: g("income"),
          cents: data.summary.incomeCents,
          tone: "positive",
          icon: <TrendingUp size={16} strokeWidth={2} />,
        },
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
      ]}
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
          label={leadBudget ? t("sharedRemaining") : g("remaining")}
          lead={leadBudget}
          value={fmt.money(remaining)}
          spent={data.summary.spendingCents}
          budget={data.budget.poolCents}
          configured={data.budget.exists}
          loading={loading}
          action={
            <button type="button" onClick={onBudget} disabled={busy} className="dashboard-link">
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
        />
      }
      actions={
        <>
          <button type="button" onClick={onViewAll} className="dashboard-link">
            {t("viewTransactions")}
          </button>
          <button type="button" onClick={onBudget} className="dashboard-link">
            {t("viewBudget")}
          </button>
        </>
      }
    />
  );
}
