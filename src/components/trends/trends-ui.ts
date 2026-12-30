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
/** Lines behind a chart. Cozy and light Elegant hide ordinary borders but still need these. */
export const CHART_GRID = "var(--chart-grid, var(--border))";
/** Pie slices with a colour of their own; further rows share the last one. */
export const PIE_SLICES = 6;
/** Full screen has room for twice as many: the same hues again, lighter. */
export const FULL_PIE_SLICES = PIE_SLICES * 2;
/** Ink for a slice and its row in the list, by position; null for the rest. */
export const sliceInk = (index: number | null, slices = PIE_SLICES) => {
  if (index === null || index >= slices) return "var(--chart-slice-rest)";
  const hue = `var(--chart-slice-${(index % PIE_SLICES) + 1})`;
  return index < PIE_SLICES ? hue : `color-mix(in srgb, ${hue} 60%, var(--card))`;
};
