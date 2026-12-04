"use client";

import { ChevronDown, ListChecks, Search, SlidersHorizontal } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Popover } from "@/components/ui/Popover";
import { Select } from "@/components/ui/Select";
import type { GroupCategory, GroupMember } from "@/lib/groups/dto";
import { buttonClass, inputClass } from "./ui";

/** Keep payer/category filters and bulk decisions in separate disclosures
 * without adding another permanent row above the records. */
export function SplitRecordsToolbar({
  period,
  members,
  categories,
  query,
  payer,
  category,
  onSearch,
  onPayer,
  onCategory,
  onBulk,
  bulkDisabled,
}: {
  period: ReactNode;
  members: GroupMember[];
  categories: GroupCategory[];
  query: string;
  payer: string;
  category: string;
  onSearch: (value: string) => void;
  onPayer: (value: string) => void;
  onCategory: (value: string) => void;
  onBulk: (decision: "include" | "exclude") => void;
  bulkDisabled: boolean;
}) {
  const t = useTranslations("groups");
  const tx = useTranslations("txns");
  const filterId = useId();
  const bulkId = useId();
  const bulkTrigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<"filters" | "bulk" | null>(null);
  const active = Number(!!payer) + Number(!!category);
  return (
    <div className="split-record-toolbar">
      {period}
      <label className="split-record-search flex min-h-11 min-w-0 items-center gap-2 rounded-[10px] border border-edge bg-card px-3">
        <Search size={16} strokeWidth={2} className="shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => onSearch(event.target.value)}
          aria-label={t("splitSearch")}
          placeholder={t("splitSearch")}
          className="min-h-11 w-full min-w-0 bg-transparent text-control font-normal"
        />
      </label>
      <div className="split-toolbar-filter">
        <button
          type="button"
          className={buttonClass}
          aria-expanded={open === "filters"}
          aria-controls={open === "filters" ? filterId : undefined}
          onClick={() => setOpen(open === "filters" ? null : "filters")}
        >
          <SlidersHorizontal size={16} strokeWidth={2} aria-hidden />
          {tx("filters")}
          {active > 0 && <span>· {active}</span>}
        </button>
      </div>
      <Popover open={open === "bulk"} onClose={() => setOpen(null)} className="split-toolbar-bulk">
        <button
          type="button"
          className={buttonClass}
          ref={bulkTrigger}
          aria-expanded={open === "bulk"}
          aria-controls={open === "bulk" ? bulkId : undefined}
          disabled={bulkDisabled}
          onClick={() => setOpen(open === "bulk" ? null : "bulk")}
        >
          <ListChecks size={16} strokeWidth={2} aria-hidden />
          {t("splitBulkActions")}
          <ChevronDown size={14} strokeWidth={2} aria-hidden />
        </button>
        {open === "bulk" && (
          <div
            id={bulkId}
            className="split-toolbar-popover shadow-lg"
            onKeyDown={(event) => {
              if (event.key === "Escape") bulkTrigger.current?.focus();
            }}
          >
            {(["include", "exclude"] as const).map((decision) => (
              <button
                key={decision}
                type="button"
                disabled={bulkDisabled}
                className="min-h-11 rounded-[8px] px-3 text-left text-label font-medium hover:bg-track"
                onClick={() => {
                  onBulk(decision);
                  setOpen(null);
                  bulkTrigger.current?.focus();
                }}
              >
                {t(decision === "include" ? "includeShown" : "keepOrSkipShown")}
              </button>
            ))}
          </div>
        )}
      </Popover>
      {open === "filters" && (
        <div id={filterId} className="split-toolbar-filter-panel">
          <Select
            aria-label={t("paidBy")}
            className={inputClass}
            value={payer}
            onChange={(event) => onPayer(event.target.value)}
          >
            <option value="">{t("splitAllPayers")}</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t("category")}
            className={inputClass}
            value={category}
            onChange={(event) => onCategory(event.target.value)}
          >
            <option value="">{t("splitAllCategories")}</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </div>
      )}
    </div>
  );
}
