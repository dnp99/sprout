"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { groupContextPath } from "@/lib/groups/context-navigation";
import type { GroupListItem, GroupSummary } from "@/lib/groups/dto";
import { splitGroupName } from "@/lib/groups/group-name";
import { groupToday } from "@/lib/groups/navigation";
import { groupFetch } from "@/state/groups";
import { GroupEmoji } from "@/components/ui/LedgerEmoji";
import { GroupMembersLine } from "./GroupMembersLine";

/** Each group at a glance. Names come from the list already loaded; members and
 * money follow, and the cards stay usable if that request fails. */
export function GroupCards({ list, section }: { list: GroupListItem[]; section: string }) {
  const t = useTranslations("groups");
  const settings = useTranslations("groupSettings");
  const fmt = useFormatters();
  const [summaries, setSummaries] = useState<GroupSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const month = groupToday().slice(0, 7);
  useEffect(() => {
    let current = true;
    groupFetch<{ summaries: GroupSummary[] }>(`/api/groups/summaries?month=${month}`)
      .then((data) => current && setSummaries(data.summaries))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [month]);
  const balance = (cents: number) =>
    cents
      ? t(cents > 0 ? "youAreOwed" : "youOwe", { amount: fmt.money(Math.abs(cents)) })
      : settings("settled");
  // Archived groups are kept for reference, so they come after the live ones.
  const ordered = [...list].sort((a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt));
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {ordered.map((group) => {
        const summary = summaries?.find((item) => item.id === group.id);
        const loading = !summaries && !failed;
        const badge = group.archivedAt ? t("archived") : group.role === "owner" ? t("owner") : "";
        return (
          <li key={group.id} className="min-w-0">
            <Link
              href={groupContextPath(group.id, section)}
              className="group-card flex h-full flex-col rounded-[14px] border border-edge bg-card p-4 transition hover:border-primary sm:p-5"
            >
              <span className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid h-11 w-11 flex-none place-items-center rounded-[10px] bg-track"
                >
                  <GroupEmoji name={group.name} size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <strong className="min-w-0 truncate text-[15px] font-bold">
                      {splitGroupName(group.name).label}
                    </strong>
                    {badge && (
                      <span className="flex-none rounded-full bg-track px-2 py-0.5 text-meta font-medium text-muted">
                        {badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-muted">
                    <GroupMembersLine members={summary?.members} />
                  </span>
                </span>
                <ChevronRight
                  size={17}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="flex-none text-muted"
                />
              </span>
              {(loading || summary) && (
                <span className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-3 border-t border-edge pt-3">
                  <Figure
                    label={t("spentIn", { month: fmt.monthKey(month) })}
                    value={summary && fmt.money(summary.spendingCents)}
                  />
                  <Figure
                    label={t("yourBalance")}
                    value={summary && balance(summary.balanceCents)}
                  />
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Figure({ label, value }: { label: string; value?: string }) {
  return (
    <span className="block min-w-0">
      <span className="block text-meta text-muted">{label}</span>
      {value ? (
        <span className="mt-1 block text-[15px] font-bold leading-5 text-ink">{value}</span>
      ) : (
        <span aria-hidden="true" className="skeleton-fill mt-1 block h-5 w-20 rounded" />
      )}
    </span>
  );
}
