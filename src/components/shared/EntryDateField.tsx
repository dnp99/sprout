"use client";

import type { Ref } from "react";
import { useTranslations } from "next-intl";
import { DatePicker } from "@/components/ui/DatePicker";
import { Pill } from "@/components/ui/Pill";
import { localCalendarDate, shiftCalendarDate } from "@/lib/calendar";
import { TransactionField } from "./TransactionEntryShell";

/** Date with one-tap Today / Yesterday. Phones always show the shortcuts, on
 * the row before the picker; desktop shows them only when the row is free. */
export function EntryDateField({
  id,
  mobile,
  shortcuts,
  value,
  invalid,
  scanField,
  fieldClass,
  inputRef,
  onChange,
  onTouched,
  onNext,
}: {
  id: string;
  mobile: boolean;
  shortcuts: boolean;
  value: string;
  invalid: boolean;
  scanField: object;
  fieldClass: string;
  inputRef: Ref<HTMLButtonElement>;
  onChange: (value: string) => void;
  onTouched: () => void;
  onNext: () => void;
}) {
  const t = useTranslations("addFlow");
  const entry = useTranslations("transactionEntry");
  // Quick-picks use the device-local day, like the default date value: the UTC
  // day rolls over to tomorrow during local evenings (e.g. after 7 pm EST).
  const today = localCalendarDate();
  const shortcut = (day: string, label: string) => (
    <Pill
      selected={value === day}
      onClick={() => {
        onTouched();
        onChange(day);
      }}
    >
      {label}
    </Pill>
  );
  const pills = shortcuts && (
    <>
      {shortcut(today, entry("today"))}
      {shortcut(shiftCalendarDate(today, -1), entry("yesterday"))}
    </>
  );
  const picker = (
    <DatePicker
      ref={inputRef}
      required
      aria-label={mobile ? t("transactionDate") : undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-date-error` : undefined}
      onBlur={onTouched}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        onTouched();
        if (value) onNext();
      }}
      className={fieldClass}
    />
  );
  return (
    <div className="min-w-0">
      {mobile ? (
        // Not a <label>: tapping its text would press the first button, Today.
        <div className="grid min-w-0 gap-1.5">
          <span aria-hidden="true" className="text-label font-semibold text-muted">
            {t("date")}
          </span>
          <div {...scanField} className="receipt-scan-field flex flex-wrap items-center gap-2">
            {pills}
            <div className="min-w-[148px] flex-1">{picker}</div>
          </div>
        </div>
      ) : (
        <TransactionField label={t("transactionDate")} required>
          <div {...scanField} className="receipt-scan-field flex items-center gap-2">
            {picker}
            {pills}
          </div>
        </TransactionField>
      )}
      {invalid && (
        <p id={`${id}-date-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {entry("dateRequired")}
        </p>
      )}
    </div>
  );
}
