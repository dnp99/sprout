"use client";

import { Calendar, ChevronLeft, ChevronRight, Search } from "lucide-react";

type MonthSelectorIcon = "calendar" | "search" | "none";

/** Shared visual shell for every web/mobile month control. Domain wrappers own
 * which month is selected; this component owns consistent chrome, focus,
 * disabled states, and arrow sizing. Omit both callbacks for read-only context. */
export function MonthSelector({
  label,
  shortLabel,
  tightLabel,
  onLabelClick,
  labelRef,
  expanded,
  labelDisabled = false,
  onPrevious,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  previousTitle,
  nextTitle,
  previousLabel = "Previous month",
  nextLabel = "Next month",
  fitLabel = false,
  compact = false,
  icon = onPrevious || onNext || compact ? "none" : "calendar",
  muted = false,
  trailing,
  fullWidth = false,
  ariaLabel = "Month selector",
  className = "",
}: {
  label: string;
  /** Abbreviated phone label preserves room for the page title and 44px arrows. */
  shortLabel?: string;
  /** Replaces the phone label where the picker is too narrow for it (mobile-transactions.css). */
  tightLabel?: string;
  onLabelClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  labelRef?: React.Ref<HTMLButtonElement>;
  expanded?: boolean;
  labelDisabled?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  previousTitle?: string;
  nextTitle?: string;
  /** Accessible arrow names, for steppers that move by something else. */
  previousLabel?: string;
  nextLabel?: string;
  /** Size to the label: a week range is longer than the fixed month width. */
  fitLabel?: boolean;
  compact?: boolean;
  icon?: MonthSelectorIcon;
  /** Muted surface communicates an intentionally disabled/all-dates scope. */
  muted?: boolean;
  trailing?: React.ReactNode;
  /** Span the row (arrows at the edges, month centered) on mobile so a lone
   *  stepper doesn't leave the right side empty; stays inline on desktop. */
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const interactive = Boolean(onPrevious || onNext);
  const Center = onLabelClick ? "button" : "span";
  const Icon = icon === "search" ? Search : Calendar;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-stepper={interactive}
      data-muted={muted}
      data-fit-label={fitLabel || undefined}
      data-fullwidth={fullWidth || undefined}
      className={`month-selector items-center ${fullWidth ? "" : "inline-flex"} ${className}`}
    >
      {interactive && (
        <MonthArrow
          direction="previous"
          onClick={onPrevious}
          disabled={previousDisabled}
          title={previousTitle}
          label={previousLabel}
        />
      )}
      <Center
        {...(onLabelClick
          ? {
              type: "button" as const,
              onClick: onLabelClick,
              ref: labelRef,
              disabled: labelDisabled,
              "aria-haspopup": "dialog" as const,
              "aria-expanded": expanded,
            }
          : {})}
        title={label}
        className="month-selector-label flex min-h-11 items-center justify-center gap-1.5 text-center tabular-nums"
      >
        {icon !== "none" && <Icon size={14} strokeWidth={2} className="flex-none text-muted" />}
        {shortLabel ? (
          <>
            <span className={`truncate lg:hidden ${tightLabel ? "month-roomy" : ""}`}>
              {shortLabel}
            </span>
            {tightLabel && <span className="month-tight truncate lg:hidden">{tightLabel}</span>}
            <span className="hidden truncate lg:inline">{label}</span>
          </>
        ) : (
          <span className="truncate">{label}</span>
        )}
      </Center>
      {interactive && (
        <MonthArrow
          direction="next"
          onClick={onNext}
          disabled={nextDisabled}
          title={nextTitle}
          label={nextLabel}
        />
      )}
      {trailing}
    </div>
  );
}

function MonthArrow({
  direction,
  onClick,
  disabled,
  title,
  label,
}: {
  direction: "previous" | "next";
  onClick?: () => void;
  disabled: boolean;
  title?: string;
  label: string;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-label={label}
      title={disabled ? undefined : title}
      className="month-selector-arrow flex h-11 w-11 flex-none items-center justify-center disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon size={17} strokeWidth={2} />
    </button>
  );
}
