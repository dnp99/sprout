"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useDesktop } from "@/hooks/useDesktop";
import { useFormatters } from "@/i18n/useFormatters";
import { groupToday } from "@/lib/groups/navigation";
import { groupTrendSource } from "@/lib/groups/trend-source";
import { overviewHeroMetrics } from "@/lib/overview-hero-metrics";
import { quietMonth } from "@/lib/quiet-month";
import { memberMonthlyShareCents } from "@/lib/groups/split-breakdown";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { DailyNote } from "@/components/overview/HomeNote";
import { OverviewDashboard } from "@/components/overview/OverviewDashboard";
import { BudgetOverview } from "@/components/overview/BudgetOverview";
import { BudgetSpendingChart } from "@/components/overview/BudgetSpendingChart";
import { QuietMonthCard } from "@/components/overview/QuietMonthCard";
import { FrequentSpots, useHomeSpots } from "@/components/overview/FrequentSpots";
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
  addDisabled,
  onAdd,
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
  addDisabled: boolean;
  onAdd: () => void;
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
  const homeSpots = useHomeSpots(source.transactions, month);
  const spotsLoading = loading || source.loading;
  const quiet = useMemo(
    () =>
      spotsLoading || spendingCents || incomeCents
        ? null
        : quietMonth(
            source.transactions.map((row) => row.occurredAt),
            month,
          ),
    [spotsLoading, spendingCents, incomeCents, source.transactions, month],
  );
  // The jokes speak to several people, and an archived group has no "today".
  const showNote =
    month === groupToday().slice(0, 7) &&
    !data.group.archivedAt &&
    data.members.filter((member) => member.status === "active").length > 1;
  return (
    <OverviewDashboard
      quiet={
        quiet && {
          keepBudget: data.budget.exists,
          keepRecent: quiet.hasEarlier,
          card: (
            <QuietMonthCard
              quiet={quiet}
              month={month}
              onAdd={data.group.archivedAt ? undefined : onAdd}
              addDisabled={addDisabled}
              onMonthChange={onMonthChange}
            />
          ),
        }
      }
      note={
        showNote && (
          <DailyNote
            groupId={data.group.id}
            transactions={source.transactions}
            categories={source.categories}
            budgetCents={data.budget.exists ? data.budget.poolCents : 0}
            loading={spotsLoading}
            today={groupToday()}
          />
        )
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
            source.loading ? undefined : (
              <BudgetSpendingChart
                records={source.transactions}
                month={month}
                budget={data.budget.exists ? data.budget.poolCents : null}
              />
            )
          }
          footer={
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
          }
          action={
            <button
              type="button"
              onClick={onBudget}
              disabled={busy}
              className="dashboard-text-link"
            >
              {t("viewBudget")}
            </button>
          }
        />
      }
      merchants={
        <FrequentSpots
          home={homeSpots}
          month={month}
          loading={spotsLoading}
          onSeeAll={onExplore}
          groupLedger
        />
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
    />
  );
}
