"use client";

import { useId, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { DatePicker } from "@/components/ui/DatePicker";
import { Modal } from "@/components/ui/overlays";
import { Select } from "@/components/ui/Select";
import { ALL_CATEGORIES, UNCATEGORIZED, type SpendingPayer } from "@/lib/overview-insights";
import type { TrendPeriod } from "@/lib/reports";
import {
  activeFilters,
  DEFAULT_TRENDS_FILTERS,
  throughDateOf,
  type TrendsCompare,
  type TrendsFilters,
} from "@/lib/trends-page";
import type { Category } from "@/lib/types";
import { trendsButton, trendsFocus } from "./trends-ui";

/** Choices are staged and applied together; closing leaves the report as it was. */
export function TrendsFilterDialog({
  filters,
  period,
  month,
  categories,
  payers,
  onApply,
  onExport,
  onClose,
}: {
  filters: TrendsFilters;
  period: TrendPeriod;
  month: string;
  categories: Category[];
  payers?: SpendingPayer[];
  onApply: (filters: TrendsFilters) => void;
  /** Takes the choices on screen, applied or not. */
  onExport: (filters: TrendsFilters) => void;
  onClose: () => void;
}) {
  const t = useTranslations("trendsPage");
  const overview = useTranslations("overview");
  const trends = useTranslations("trends");
  const periods = useTranslations("reportPeriod");
  const [draft, setDraft] = useState(filters);
  const id = useId();
  const set = (change: Partial<TrendsFilters>) => setDraft({ ...draft, ...change });
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  // A day picked for another month no longer applies, so don't show it as active.
  const throughDate = throughDateOf(draft, period, month) ?? "";
  const compares: [TrendsCompare, string][] = [
    ["previous", t("comparePrevious")],
    ...(period === "month"
      ? ([["average", t("compareAverage")]] as [TrendsCompare, string][])
      : []),
    ["lastYear", t("compareLastYear")],
  ];
  const compare = compares.some(([value]) => value === draft.compare) ? draft.compare : "previous";
  const field = (label: string, control: ReactNode, help?: string) => (
    <div className="grid min-w-0 gap-1">
      <span className="text-label font-medium text-muted">{label}</span>
      {control}
      {help && <span className="text-meta text-muted">{help}</span>}
    </div>
  );
  const control =
    "min-h-11 w-full min-w-0 rounded-[10px] border border-edge bg-card px-3 text-control text-ink";
  return (
    <Modal title={t("filterExport")} onClose={onClose} className="report-selection-dialog">
      <div className="grid gap-4" id={id}>
        {field(
          t("compareWith"),
          <Select
            aria-label={t("compareWith")}
            value={compare}
            onChange={(event) => set({ compare: event.target.value as TrendsCompare })}
            className={control}
          >
            {compares.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>,
        )}
        {period === "month" &&
          field(
            t("throughDate"),
            <DatePicker
              aria-label={t("throughDate")}
              value={throughDate}
              min={`${month}-01`}
              max={lastDay}
              onChange={(event) => set({ throughDate: event.target.value || undefined })}
              className={control}
            />,
            t("throughDateHelp"),
          )}
        {field(
          trends("category"),
          <Select
            aria-label={trends("category")}
            value={draft.category}
            onChange={(event) => set({ category: event.target.value })}
            className={control}
          >
            <option value={ALL_CATEGORIES}>{overview("allCategories")}</option>
            {categories.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
            <option value={UNCATEGORIZED}>{overview("categoryUncategorized")}</option>
          </Select>,
        )}
        {payers &&
          field(
            t("groupPayers"),
            <Select
              aria-label={t("groupPayers")}
              value={draft.payer}
              onChange={(event) => set({ payer: event.target.value })}
              className={control}
            >
              <option value={ALL_CATEGORIES}>{overview("allPayers")}</option>
              {payers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </Select>,
          )}
        {activeFilters(draft, period, month).length > 0 && (
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_TRENDS_FILTERS)}
            className={`-my-2 min-h-11 justify-self-start rounded-[8px] px-2 text-label font-semibold text-primary hover:bg-track ${trendsFocus}`}
          >
            {overview("resetReportFilters")}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className={`action-button ${trendsButton}`}>
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className={`action-button min-h-11 rounded-[8px] bg-primary px-3 text-label font-semibold text-onprimary ${trendsFocus}`}
          >
            {periods("apply")}
          </button>
        </div>
        {/* Desktop keeps Export in the toolbar; phones have one tools button. */}
        <div className="border-t border-edge pt-4 lg:hidden">
          <button
            type="button"
            onClick={() => onExport(draft)}
            className={`${trendsButton} w-full`}
          >
            <Download size={16} aria-hidden="true" />
            {trends("exportCsv")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
