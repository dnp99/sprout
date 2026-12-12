"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, FocusEvent, KeyboardEvent, Ref } from "react";
import { createPortal } from "react-dom";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { formatPickerDay, isIsoDay } from "@/lib/date-picker";
import { DatePickerCalendar } from "./DatePickerCalendar";

/** Phones (and the narrow tablet layout) get a bottom sheet; matches the
 * `max-width: 1023px` breakpoint the mobile shell uses everywhere else. */
const SHEET_QUERY = "(max-width: 1023px)";
const POPOVER_WIDTH = 304;
const GAP = 6;
const EDGE = 12;

type Props = {
  /** ISO `YYYY-MM-DD`, or "" for no date — the same contract as a native
   * `<input type="date">`, so callers swap in without logic changes. */
  value: string;
  /** Receives a real input change event; read `event.target.value`. */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
  placeholder?: string;
  autoFocus?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  /** Fires when focus leaves the trigger for anywhere but its own calendar. */
  onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
  /** Runs before the picker's own keys; `preventDefault()` opts out of them. */
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  /** Points at the trigger button, so callers can focus the field. */
  ref?: Ref<HTMLButtonElement>;
  /** Open the calendar on mount, for click-to-edit cells that swap a label
   * for the picker (e.g. import review rows). */
  defaultOpen?: boolean;
  /** Fires whenever the calendar closes: a pick, Clear, Escape or a click away. */
  onClose?: () => void;
};

/** Write through the native value setter, then dispatch `input`: React's value
 * tracker only reports a change for setter-level writes, so callers' existing
 * `onChange` handlers receive a genuine event with `event.target.value`. */
function commitNativeValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Themed replacement for `<input type="date">`. A hidden text input keeps
 * form semantics (name, `required` validation, React change events) while the
 * visible trigger shows the localized date and opens `DatePickerCalendar` —
 * a viewport-clamped popover on desktop, a bottom sheet on phones. Like
 * `Select`, the overlay portals into the nearest dialog and copies the ledger
 * context so palette tokens (and cozy's group tint) still resolve. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  required,
  disabled,
  id,
  name,
  className = "",
  style,
  placeholder,
  autoFocus,
  onBlur,
  onKeyDown,
  ref,
  defaultOpen,
  onClose,
  ...aria
}: Props) {
  const t = useTranslations("datePicker");
  const locale = useStore((s) => s.locale);
  const uid = useId();
  const native = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [context, setContext] = useState<string | undefined>();
  const hasValue = isIsoDay(value);

  function setTriggerRef(node: HTMLButtonElement | null) {
    trigger.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }

  function show() {
    if (disabled || !trigger.current) return;
    setSheet(window.matchMedia(SHEET_QUERY).matches);
    setHost(trigger.current.closest<HTMLElement>('[role="dialog"]') ?? document.body);
    setContext(
      trigger.current.closest<HTMLElement>("[data-ledger-context]")?.dataset.ledgerContext,
    );
    setPosition(null);
    setOpen(true);
  }
  function close(refocus = true) {
    setOpen(false);
    if (refocus) trigger.current?.focus();
    onClose?.();
  }
  function commit(day: string) {
    if (native.current) commitNativeValue(native.current, day);
    close();
  }

  // Mount-only: a click-to-edit caller asks for the calendar straight away.
  useEffect(() => {
    if (defaultOpen) show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Measure the rendered popover, then place it below the trigger (or above
  // when there is more room there), clamped so it never leaves the viewport.
  useLayoutEffect(() => {
    if (!open || sheet || !trigger.current || !popup.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const height = popup.current.offsetHeight;
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - EDGE * 2);
    const below = window.innerHeight - rect.bottom - EDGE;
    const fitsBelow = below >= height + GAP || below >= rect.top - EDGE;
    const top = fitsBelow ? rect.bottom + GAP : rect.top - height - GAP;
    setPosition({
      left: Math.max(EDGE, Math.min(rect.left, window.innerWidth - width - EDGE)),
      top: Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE)),
    });
  }, [open, sheet]);

  useEffect(() => {
    if (!open) return;
    const inside = (target: EventTarget | null) =>
      trigger.current?.contains(target as Node) || popup.current?.contains(target as Node);
    const outside = (event: PointerEvent) => !inside(event.target) && close(false);
    // A page scroll or resize would strand the anchored popover; the sheet is
    // not anchored, so it stays put.
    const reflow = (event: Event) => !sheet && !inside(event.target) && close(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("scroll", reflow, true);
    window.addEventListener("resize", reflow);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("scroll", reflow, true);
      window.removeEventListener("resize", reflow);
    };
    // Re-subscribe only when the overlay opens or changes form. close() uses
    // refs, setters and the onClose captured at open; callers pass a plain
    // state reset there, so that copy behaves the same as a fresh one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sheet]);

  const calendar = (
    <DatePickerCalendar
      value={value}
      min={min}
      max={max}
      locale={locale}
      labelId={`${uid}-label`}
      onSelect={commit}
      onClear={required ? undefined : () => commit("")}
      onDismiss={() => close()}
    />
  );

  return (
    <>
      <button
        type="button"
        ref={setTriggerRef}
        id={id}
        disabled={disabled}
        style={style}
        autoFocus={autoFocus}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${uid}-dialog` : undefined}
        {...aria}
        data-empty={!hasValue || undefined}
        className={`date-picker-trigger ${className}`}
        onClick={() => (open ? close() : show())}
        onBlur={(event) => {
          if (!popup.current?.contains(event.relatedTarget as Node)) onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key === "Enter" || event.key === " " || (event.key === "ArrowDown" && !open)) {
            event.preventDefault();
            show();
          }
        }}
      >
        <span className="date-picker-value">
          {hasValue ? formatPickerDay(value, locale) : (placeholder ?? t("placeholder"))}
        </span>
        <CalendarDays size={16} strokeWidth={2} aria-hidden="true" className="date-picker-icon" />
      </button>
      {/* After the trigger, so a wrapping <label> targets the button. */}
      <input
        ref={native}
        type="text"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange?.(event)}
        onInvalid={(event) => {
          // The hidden field can't show a bubble; send the user to the trigger.
          event.preventDefault();
          trigger.current?.focus();
        }}
      />
      {open &&
        createPortal(
          <div
            data-ledger-context={context}
            className={sheet ? "date-picker-sheet-backdrop" : undefined}
            onClick={(event) => {
              event.stopPropagation();
              if (sheet && event.target === event.currentTarget) close();
            }}
          >
            <div
              ref={popup}
              id={`${uid}-dialog`}
              role="dialog"
              aria-modal={sheet || undefined}
              aria-labelledby={`${uid}-label`}
              data-sheet={sheet || undefined}
              className="date-picker-popover"
              style={
                sheet
                  ? undefined
                  : {
                      position: "fixed",
                      left: position?.left ?? 0,
                      top: position?.top ?? 0,
                      width: `min(${POPOVER_WIDTH}px, calc(100vw - ${EDGE * 2}px))`,
                      visibility: position ? "visible" : "hidden",
                    }
              }
              onKeyDown={(event) => {
                // Keys handled here must not reach forms/dialogs in the React
                // tree above the portal (e.g. a form's Enter-to-advance).
                event.stopPropagation();
                if (event.key === "Escape") {
                  event.preventDefault();
                  close();
                }
              }}
              onBlur={(event) => {
                const next = event.relatedTarget as Node | null;
                if (next && !popup.current?.contains(next) && next !== trigger.current)
                  close(false);
              }}
            >
              {sheet && <span className="date-picker-grabber" aria-hidden="true" />}
              {calendar}
            </div>
          </div>,
          host ?? document.body,
        )}
    </>
  );
}
