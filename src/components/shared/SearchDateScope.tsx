"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Select } from "@/components/ui/Select";
import { validSearchDate } from "@/lib/search-dates";
import { TransactionDateGrid } from "./TransactionDateGrid";

/** Both ledgers can follow the header month or draft inclusive date bounds. */
export function SearchDateScope({
  from: initialFrom = "",
  to: initialTo = "",
  month,
  onChange,
  monthScope = "all",
}: {
  monthScope?: "month" | "all";
  from?: string;
  to?: string;
  month: string;
  onChange: (from: string, to: string, scope?: "month" | "all") => void;
}) {
  const t = useTranslations("groups");
  const overview = useTranslations("overview");
  const txns = useTranslations("txns");
  const from = validSearchDate(initialFrom);
  const to = validSearchDate(initialTo);
  const [mode, setMode] = useState(
    !from && !to ? (monthScope === "month" ? "selected" : "all") : from === to ? "day" : "range",
  );
  const field = "min-h-11 w-full rounded-[10px] border border-edge bg-card px-3 text-base text-ink";
  return (
    <div className="space-y-2">
      <Select
        aria-label={t("searchScope")}
        value={mode}
        className={field}
        onChange={(event) => {
          const next = event.target.value;
          setMode(next);
          if (next === "all") onChange("", "");
          else if (next === "selected") onChange("", "", "month");
          else if (from || to) onChange("", "", monthScope);
        }}
      >
        <option value="all">{t("allDates")}</option>
        <option value="selected">{t("selectedMonth")}</option>
        <option value="day">{overview("chooseDate")}</option>
        <option value="range">{txns("dateRange")}</option>
      </Select>
      {(mode === "day" || mode === "range") && (
        <TransactionDateGrid
          key={mode}
          mode={mode}
          month={month}
          from={from}
          to={to}
          onChange={onChange}
        />
      )}
    </div>
  );
}
