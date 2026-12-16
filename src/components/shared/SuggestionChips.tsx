"use client";

import { Children, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { chipFitCount } from "@/lib/chip-fit";

/** Matches the row's `gap-2`; chipFitCount needs it to add up chip widths. */
const GAP = 8;

/** A labelled row of suggestion chips (Frequent categories, Recent merchants)
 * on the add-transaction form. Collapsed, it shows only the chips that fit on
 * one line, so the row never wraps; "See more" expands to every chip, wrapped.
 *
 * Every chip stays mounted so it can be measured: the ones that don't fit are
 * taken out of flow and hidden (not focusable), and a ResizeObserver
 * re-counts when the row's width changes (rotation, dialog resize). */
export function SuggestionChips({
  label,
  collapsedCount = 3,
  children,
}: {
  label: string;
  /** Upper bound on collapsed chips even when more would fit. */
  collapsedCount?: number;
  children: ReactNode[];
}) {
  const entry = useTranslations("transactionEntry");
  const row = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(false);
  const chips = Children.toArray(children);
  const count = chips.length;
  const [fit, setFit] = useState(Math.min(count, collapsedCount));

  useLayoutEffect(() => {
    const el = row.current;
    if (!el || showAll) return;
    const measure = () => {
      const widths = [...el.children].map((chip) => (chip as HTMLElement).offsetWidth);
      setFit(chipFitCount(widths, el.clientWidth, GAP, collapsedCount));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count, collapsedCount, showAll]);

  const canToggle = count > fit;
  return (
    <div className="mt-2 flex items-start gap-2">
      <span className="inline-flex min-h-11 shrink-0 items-center text-meta text-subtle">
        {label}
      </span>
      <div
        ref={row}
        className={`relative flex min-h-11 min-w-0 flex-1 items-center gap-2 ${
          showAll ? "flex-wrap" : "overflow-hidden"
        }`}
      >
        {chips.map((chip, index) => {
          const hidden = !showAll && index >= fit;
          return (
            <span
              key={index}
              aria-hidden={hidden || undefined}
              className={`flex min-w-0 shrink-0 ${hidden ? "invisible absolute left-0 top-0" : ""}`}
            >
              {chip}
            </span>
          );
        })}
      </div>
      {canToggle || showAll ? (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((value) => !value)}
          className="inline-flex min-h-11 shrink-0 items-center text-label font-semibold text-primary hover:underline"
        >
          {showAll ? entry("seeLess") : entry("seeMore")}
        </button>
      ) : null}
    </div>
  );
}

/** Recent merchant names as quick-pick chips under the merchant field. */
export function RecentMerchantChips({
  names,
  disabled = false,
  onPick,
}: {
  names: string[];
  disabled?: boolean;
  onPick: (name: string) => void;
}) {
  const entry = useTranslations("transactionEntry");
  return (
    <SuggestionChips label={entry("recent")}>
      {names.map((name) => (
        <button
          key={name}
          type="button"
          disabled={disabled}
          onClick={() => onPick(name)}
          className="suggestion-chip inline-flex shrink-0 items-center rounded-full border border-edge px-3 text-label text-muted hover:bg-track disabled:opacity-50"
        >
          {name}
        </button>
      ))}
    </SuggestionChips>
  );
}
