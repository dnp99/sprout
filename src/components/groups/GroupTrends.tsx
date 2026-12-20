"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { TrendsPage } from "@/components/trends/TrendsPage";
import type { TrendsScope } from "@/components/trends/TrendsToolbar";
import { useFormatters } from "@/i18n/useFormatters";
import { memberWindowPaidCents } from "@/lib/groups/accounting";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { memberWindowShareCents } from "@/lib/groups/split-breakdown";
import { groupTrendSource } from "@/lib/groups/trend-source";
import { periodMonthKeys } from "@/lib/reports";
import type { TrendsSide } from "@/lib/trends-page";

/** Group Trends reads the complete authorized history and the actual payer of
 * each record; shares and authors never stand in for who paid. */
export function GroupTrends({
  data,
  scope,
  onScopeChange,
}: {
  data: GroupSnapshot;
  scope: TrendsScope;
  onScopeChange: (scope: TrendsScope) => void;
}) {
  const t = useTranslations("trendsPage");
  const groups = useTranslations("groups");
  const txns = useTranslations("txns");
  const fmt = useFormatters();
  const [side, setSide] = useState<TrendsSide>("spending");
  const source = useMemo(
    () =>
      groupTrendSource(data, {
        sharedFunds: groups("sharedFunds"),
        uncategorized: groups("uncategorized"),
        unassignedIncome: txns("unassignedIncome"),
      }),
    [data, groups, txns],
  );
  const { memberId } = data.group;
  const { shareCents, paidCents } = useMemo(() => {
    const entries = data.reportEntries ?? [];
    const months = periodMonthKeys(scope.period, scope.month);
    return {
      shareCents: memberWindowShareCents(data, entries, months, memberId),
      paidCents: memberWindowPaidCents(entries, months, memberId),
    };
  }, [data, scope.period, scope.month, memberId]);
  return (
    <TrendsPage
      {...scope}
      transactions={source.transactions}
      categories={source.categories}
      payers={source.payers}
      recurring={data.recurring ?? []}
      loading={source.loading}
      side={side}
      onSideChange={setSide}
      onScopeChange={onScopeChange}
      groupFigures={[
        { label: t("yourShareFigure"), value: fmt.money(shareCents) },
        { label: t("youPaidFigure"), value: fmt.money(paidCents) },
      ]}
    />
  );
}
