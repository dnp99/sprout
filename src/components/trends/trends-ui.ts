/** Shared class names keep every Trends surface on one card and button shape. */
export const trendsCard =
  "min-w-0 rounded-[10px] border border-edge bg-card p-3.5 lg:rounded-[14px] lg:p-[18px]";
export const trendsFocus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
export const trendsButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-edge bg-card px-3 text-label font-medium text-ink hover:bg-track ${trendsFocus}`;
/** Smallest chart scale ($10): below it, whole-dollar axis labels repeat. */
export const MIN_AXIS_CENTS = 1000;
/** Primary fills can be pale; marks use the established chart role instead. */
export const CHART_INK = "var(--chart-brand, var(--primary-ink))";
/** The second series, or the months around the one in question. */
export const CHART_INK_SOFT = `color-mix(in srgb, ${CHART_INK} 45%, var(--card))`;
