"use client";

import { EverydayCalendar, type CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { useTranslations } from "next-intl";
import { groupIncomeSourceName } from "@/lib/groups/income-source-label";
import { recordName } from "@/lib/record-name";

/** Calendar rows are returned independently of the 50-row ledger page so day
 * and history totals never silently omit older records in a busy household. */
export function GroupCalendar({
  data,
  month,
  onMonthChange,
  onEdit,
  onViewAll,
  loading,
  busy,
  dashboard = false,
  phone = false,
  renderCards,
}: {
  data: GroupSnapshot;
  loading: boolean;
  busy: boolean;
  dashboard?: boolean;
  phone?: boolean;
  renderCards?: CalendarCardLayout;
  month: string;
  onMonthChange: (month: string) => void;
  onEdit: (entry: GroupEntry) => void;
  onViewAll: () => void;
}) {
  const t = useTranslations("groups");
  const txns = useTranslations("txns");
  const entries = data.calendarEntries ?? [];
  return (
    <EverydayCalendar
      dashboard={dashboard}
      phone={phone}
      renderCards={renderCards}
      month={month}
      loading={loading}
      disabled={busy}
      onMonthChange={onMonthChange}
      records={entries.map((row) => {
        const income = row.kind === "income";
        const category = income
          ? undefined
          : data.categories.find((item) => item.id === row.categoryId);
        const payer =
          data.members.find((member) => member.id === row.payerId)?.name ?? t("sharedFunds");
        return {
          id: row.id,
          createdAt: row.createdAt,
          note: row.note,
          date: row.occurredOn,
          name: recordName(row.merchant || t(row.kind)),
          emoji: category?.emoji ?? (income ? "💰" : "🏷️"),
          category: income
            ? (groupIncomeSourceName(data, row) ?? txns("unassignedIncome"))
            : (category?.name ?? t("uncategorized")),
          payerLabel: phone ? `${t("paidBy")}: ${payer}` : t("paidByName", { name: payer }),
          amountCents: row.amountCents,
          spendingCents: row.kind === "income" ? 0 : -row.amountCents,
          incomeCents: row.kind === "income" ? row.amountCents : 0,
        };
      })}
      onEdit={
        data.group.archivedAt
          ? undefined
          : (id) => {
              const row = entries.find((item) => item.id === id);
              if (row && !data.group.archivedAt) onEdit(row);
            }
      }
      onViewAll={onViewAll}
    />
  );
}
