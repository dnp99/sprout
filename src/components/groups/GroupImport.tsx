"use client";
import { categoryIdsByLabel } from "@/lib/categories/labels";
import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { GroupEmoji } from "@/components/ui/LedgerEmoji";
import { splitGroupName } from "@/lib/groups/group-name";
import { Import } from "@/components/web/views/Import";
import { Select } from "@/components/ui/Select";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { buttonClass } from "./ui";

/** Reuse the personal review workspace with an explicit group-only destination.
 * The selected payer applies to this file; author remains the signed-in member.
 * The group settings sit in one compact strip above the upload card (destination,
 * payer, and an ⓘ toggle for the import rules) so the page matches Personal. The
 * payer locks once rows are in Review: it decides which rows already exist, so
 * changing it means going back and reviewing again. */
export function GroupImport({
  data,
  refresh,
  onViewTransactions,
  onBusyChange,
}: {
  data: GroupSnapshot;
  refresh: () => Promise<void>;
  onViewTransactions: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const t = useTranslations("groups");
  const [payer, setPayer] = useState(data.group.memberId);
  const [rulesOpen, setRulesOpen] = useState(false);
  const categories = useMemo(
    () => data.categories.filter((category) => !category.archived),
    [data.categories],
  );
  const categoryNames = useMemo(() => [...categoryIdsByLabel(categories).keys()], [categories]);
  const disabled = Boolean(data.group.archivedAt);
  const payerName =
    payer === "shared" ? t("sharedFunds") : (data.members.find((m) => m.id === payer)?.name ?? "");
  const detail = (
    <p className="mt-3 rounded-[10px] bg-bg p-3 text-sm text-ink">
      {t("importDestination", { name: data.group.name, payer: payerName })}
    </p>
  );
  return (
    <Import
      target={{
        group: true,
        groupId: data.group.id,
        aiDescription: t("groupImportAi"),
        endpoint: `/api/groups/${data.group.id}/import`,
        categoryNames,
        categories,
        disabled,
        extraBody: {
          payerId: payer === "shared" ? null : payer,
          settlement: payer !== "shared",
          revision: data.group.revision,
        },
        onSuccess: refresh,
        onConflict: refresh,
      }}
      onBusyChange={onBusyChange}
      onViewTransactions={onViewTransactions}
      confirmation={detail}
      controls={(reviewing) => (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border border-edge bg-card px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-muted">
              <GroupEmoji name={data.group.name} />
              <span className="truncate">
                {t.rich("groupImportInto", {
                  name: splitGroupName(data.group.name).label,
                  b: (chunks) => <span className="font-semibold text-ink">{chunks}</span>,
                })}
              </span>
            </div>
            <label className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-muted">
              <span className="whitespace-nowrap">{t("importPayer")}</span>
              <Select
                value={payer}
                className="min-h-9 min-w-0 rounded-[10px] border border-edge bg-card px-2.5 text-[13px] font-semibold text-ink focus:border-primary focus:outline-none"
                disabled={disabled || reviewing}
                onChange={(event) => setPayer(event.target.value)}
              >
                {data.members
                  .filter((m) => m.status === "active")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                <option value="shared">{t("sharedFunds")}</option>
              </Select>
            </label>
            <button
              type="button"
              aria-expanded={rulesOpen}
              onClick={() => setRulesOpen(!rulesOpen)}
              className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2 text-[12.5px] font-semibold text-muted transition hover:bg-track hover:text-ink"
            >
              <Info size={14} strokeWidth={2} aria-hidden="true" />
              {t("groupImportRules")}
            </button>
          </div>
          {rulesOpen && (
            <p className="mt-2 rounded-[12px] bg-bg px-4 py-3 text-[12.5px] leading-relaxed text-muted">
              {t("groupImportHint")}
            </p>
          )}
          {data.group.archivedAt && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {t("archivedNotice")}
            </p>
          )}
          {(!data.splitDefaults.valid || data.categorySplits?.some((s) => !s.valid)) && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {t("importDefaultsInvalid")}
            </p>
          )}
        </div>
      )}
      exportSource={{
        transactions: (data.reportEntries ?? []).map((entry) => ({
          occurredAt: `${entry.occurredOn}T12:00:00Z`,
        })),
        endpoint: `/api/groups/${data.group.id}/export?format=transactions`,
        filename: "sprout-group-transactions",
        description: t("groupExportHint"),
        footer: (
          <a className={buttonClass} href={`/api/groups/${data.group.id}/export`}>
            {t("groupAuditExport")}
          </a>
        ),
      }}
    />
  );
}
