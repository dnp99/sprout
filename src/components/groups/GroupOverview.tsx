"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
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
  return (
    <OverviewDashboard
      period={fmt.monthKey(month)}
      frequentSpotsFirst
      loading={loading}
      metrics={[
        { label: g("householdSpending"), cents: data.summary.spendingCents },
        { label: g("income"), cents: data.summary.incomeCents, tone: "positive" },
        // The viewer's split-adjusted cost and what they actually fronted. Both are
        // computed server-side for the signed-in member (see monthlySummary).
        { label: g("yourShare"), cents: yourShareCents },
        { label: g("youPaid"), cents: data.summary.youPaidCents },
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
        />
      )}
      budget={
        <BudgetOverview
          title={t("sharedBudget")}
          label={g("remaining")}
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
