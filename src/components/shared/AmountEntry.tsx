"use client";

import { useState, type ChangeEvent } from "react";
import { typedAmountKeys } from "@/lib/amount-entry";

/** Cents entry uses a trailing focus cue because digits always fill from the right. */
export function AmountEntry({
  label,
  display,
  onKey,
  required = false,
  inputMode = "numeric",
  invalid = false,
  describedBy,
  onNext,
  compact = false,
  autoFocus = true,
  onFocus,
  disabled,
}: {
  /** Off for secondary amounts, which must not take the form's opening focus. */
  autoFocus?: boolean;
  onFocus?: () => void;
  disabled?: boolean;
  compact?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  inputMode?: "none" | "numeric";
  label: string;
  display: string;
  onKey: (key: string) => void;
  onNext?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  // Some phone keyboards (Android especially) report every key as
  // "Unidentified", so onKeyDown can't act and only the edit itself arrives.
  // Keys handled below call preventDefault, so nothing is counted twice.
  const edited = (event: ChangeEvent<HTMLInputElement>) => {
    const { inputType, data } = event.nativeEvent as InputEvent;
    typedAmountKeys({ inputType, data, before: display, after: event.target.value }).forEach(onKey);
  };
  const input = (
    <input
      autoFocus={autoFocus}
      data-initial-focus={autoFocus || undefined}
      disabled={disabled}
      value={display}
      onChange={edited}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && onNext) {
          event.preventDefault();
          onNext();
        } else if (/^[0-9]$/.test(event.key)) {
          event.preventDefault();
          onKey(event.key);
        } else if (event.key === "Backspace" || event.key === "Delete") {
          event.preventDefault();
          onKey("back");
        }
      }}
      inputMode={inputMode}
      enterKeyHint={onNext ? "next" : undefined}
      aria-label={label}
      required={required}
      aria-required={required}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={
        compact
          ? "min-h-11 w-full min-w-0 bg-transparent text-control font-semibold tabular-nums outline-none"
          : "absolute inset-0 cursor-text opacity-0 outline-none"
      }
    />
  );
  if (compact) return input;
  return (
    <label className="relative inline-flex min-h-11 cursor-text items-center">
      <span>{display}</span>
      <span
        aria-hidden
        className={`ml-1 w-[3px] self-stretch rounded-full bg-current ${focused ? "animate-caret-blink" : "opacity-0"}`}
      />
      {input}
    </label>
  );
}
