"use client";

import { formatBudgetInput } from "@/lib/format";
import { parseAmountDraft } from "@/lib/budget-plan/draft";
import { useStore } from "@/state/store";

/** The one budget amount field, for both ledgers. It holds the typed text and
 *  tidies it ("5001" → "5,001") on blur, so digits never move while typing. */
export function BudgetAmountInput({
  value,
  onChange,
  label,
  disabled = false,
  wide = false,
  initialFocus = false,
  placeholder = "–",
}: {
  value: string;
  onChange: (text: string) => void;
  label: string;
  disabled?: boolean;
  /** Full-width field (the spending limit) instead of the fixed row column. */
  wide?: boolean;
  /** Start here when the dialog opens. */
  initialFocus?: boolean;
  /** What an empty field means, when that is more than "no amount". */
  placeholder?: string;
}) {
  const locale = useStore((s) => s.locale);
  const cents = parseAmountDraft(value, locale);
  return (
    <span
      data-invalid={cents === null || undefined}
      className={`budget-amount-field flex h-11 flex-none items-center gap-1 rounded-[10px] border bg-card px-2.5 lg:h-9 ${wide ? "w-full" : "w-28"}`}
    >
      <span aria-hidden="true" className="text-control text-muted">
        $
      </span>
      <input
        value={value}
        data-initial-focus={initialFocus || undefined}
        aria-label={label}
        aria-invalid={cents === null || undefined}
        disabled={disabled}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          if (cents === null) return;
          const tidy = formatBudgetInput(cents, locale);
          if (tidy !== value) onChange(tidy);
        }}
        className={`h-full w-full min-w-0 bg-transparent tabular-nums text-ink outline-none placeholder:text-muted disabled:opacity-60 ${wide ? "" : "text-right"}`}
      />
    </span>
  );
}
