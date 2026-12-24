"use client";

import type { ReactNode } from "react";
import { Check, Minus } from "lucide-react";

/** A themed checkbox — a real (screen-reader-visible, keyboard-focusable) native
 *  input drives state, but the visible box is a styled span so it follows the
 *  light/dark tokens instead of the browser's default (which renders a bright
 *  white square in dark mode). Empty boxes keep an explicit themed boundary,
 *  including in palettes whose general hairline token is transparent. Checked = filled primary
 *  with a check, matching the design. */
export function Checkbox({
  checked,
  onChange,
  label,
  className = "",
  record = false,
  disabled = false,
  mixed = false,
  round = false,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  className?: string;
  record?: boolean;
  disabled?: boolean;
  /** Some, not all, of what this box covers is selected. */
  mixed?: boolean;
  round?: boolean;
  /** Visible text that is part of the click target. */
  children?: ReactNode;
}) {
  return (
    <label
      data-record={record || undefined}
      className={`checkbox-control inline-flex cursor-pointer items-center ${className}`}
    >
      <input
        ref={(input) => {
          // Only settable from script; it is what announces "partly checked".
          if (input) input.indeterminate = mixed;
        }}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`checkbox-indicator flex shrink-0 items-center justify-center text-onprimary transition ${round ? "h-5 w-5 rounded-full border-2" : "h-4 w-4 rounded-[4px] border-[1.5px]"} ${mixed ? "border-primary bg-primary [&>svg]:opacity-100" : "border-control bg-card [&>svg]:opacity-0"} peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-checked:[&>svg]:opacity-100`}
      >
        {mixed ? (
          <Minus size={11} strokeWidth={3} />
        ) : (
          <Check size={round ? 12 : 11} strokeWidth={3} />
        )}
      </span>
      {children}
    </label>
  );
}
