"use client";

import { useTranslations } from "next-intl";
import { Select as ThemedSelect } from "@/components/ui/Select";
import type { AmountMode, CustomState as Custom } from "@/components/shared/useImport";

/** Column pickers for "Custom mapping", shared by desktop (two columns) and
 *  mobile (one column). Only shown when the user picks Custom mapping. */
export function CustomMappingFields({
  headers,
  custom,
  setCustom,
  showIncomeSource = true,
  columns = 2,
}: {
  headers: string[];
  custom: Custom;
  setCustom: (next: Custom) => void;
  showIncomeSource?: boolean;
  columns?: 1 | 2;
}) {
  const t = useTranslations("importer");
  const pick = (
    label: string,
    key: Exclude<keyof Custom, "amountExpensesArePositive" | "amountMode">,
    optional = false,
  ) => (
    <ColumnSelect
      label={label}
      headers={headers}
      value={custom[key]}
      onChange={(v) => setCustom({ ...custom, [key]: v })}
      optional={optional}
    />
  );
  return (
    <div className={`mt-4 grid gap-3 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
      {pick(t("colDate"), "date")}
      {pick(t("colMerchant"), "merchant")}
      <label className="block sm:col-span-2">
        <FieldLabel>{t("amountFormat")}</FieldLabel>
        <ThemedSelect
          value={custom.amountMode}
          onChange={(e) => setCustom({ ...custom, amountMode: e.target.value as AmountMode })}
          className={selectClass}
        >
          <option value="signed">{t("modeSigned")}</option>
          <option value="debitCredit">{t("modeDebitCredit")}</option>
          <option value="inflowOutflow">{t("modeInflowOutflow")}</option>
        </ThemedSelect>
      </label>
      {custom.amountMode === "signed" && (
        <>
          {pick(t("colAmount"), "amountColumn")}
          <label className="flex cursor-pointer items-start gap-2 text-[12.5px] font-medium text-ink sm:col-span-2">
            <input
              type="checkbox"
              checked={custom.amountExpensesArePositive}
              onChange={(e) =>
                setCustom({ ...custom, amountExpensesArePositive: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>
              {t("expensesArePositive")}
              <span className="block text-[11.5px] font-normal text-muted">
                {t("expensesArePositiveHint")}
              </span>
            </span>
          </label>
        </>
      )}
      {custom.amountMode === "debitCredit" && (
        <>
          {pick(t("colDebit"), "debitColumn")}
          {pick(t("colCredit"), "creditColumn")}
        </>
      )}
      {custom.amountMode === "inflowOutflow" && (
        <>
          {pick(t("colInflow"), "inflowColumn")}
          {pick(t("colOutflow"), "outflowColumn")}
        </>
      )}
      {pick(t("colCategory"), "category", true)}
      {pick(t("colTransactionType"), "transactionType", true)}
      {showIncomeSource && pick(t("colIncomeSource"), "incomeSource", true)}
    </div>
  );
}

const selectClass =
  "mt-1 w-full rounded-[10px] border border-edge bg-card px-3 py-2.5 text-[13px] font-medium text-ink outline-none";

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{children}</span>
  );
}

function ColumnSelect({
  label,
  headers,
  value,
  onChange,
  optional,
}: {
  label: string;
  headers: string[];
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
}) {
  const t = useTranslations("importer");
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      <ThemedSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        <option value="">{optional ? t("selectNone") : t("selectPick")}</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </ThemedSelect>
    </label>
  );
}
