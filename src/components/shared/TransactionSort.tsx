"use client";

import { ArrowDownUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Select } from "@/components/ui/Select";
import { emptyFilterDraft } from "@/lib/transactions/filter-draft";
import type { FilterOption } from "./TransactionFilterEditor";
import { ToolTip } from "./ToolLabel";

/** Sorts at once, from the desktop toolbar or as an icon in the phone month row. */
export function TransactionSort({
  sorts,
  value,
  disabled,
  onChange,
  phone = false,
}: {
  sorts: FilterOption[];
  value: string;
  disabled?: boolean;
  onChange: (sort: string) => void;
  phone?: boolean;
}) {
  const t = useTranslations("txns");
  const current = `${t("sortLabel")}: ${sorts.find((option) => option.value === value)?.label ?? ""}`;
  // The icon alone can't say which order is on, so its name does and its tint shows a change.
  const tint =
    value === emptyFilterDraft.sort ? "bg-card text-muted" : "bg-primary-soft text-primary";
  return (
    <Select
      aria-label={phone ? current : t("sortLabel")}
      title={phone ? current : undefined}
      leading={
        <>
          <ArrowDownUp size={phone ? 17 : 16} strokeWidth={2} aria-hidden="true" />
          {!phone && <ToolTip collapse="medium">{current}</ToolTip>}
        </>
      }
      className={
        phone
          ? `phone-sort-select ledger-tool-button h-11 w-11 shrink-0 justify-center rounded-[10px] border border-edge transition-colors ${tint}`
          : "ledger-sort-select"
      }
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {sorts.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
