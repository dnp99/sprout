/** How many leading chips fit on one line of `available` px, given each chip's
 * width and the gap between them. Used by the add-transaction Frequent/Recent
 * rows, which show one line and put the rest behind "See more".
 *
 * Always at least one chip (a lone wide chip is clipped, not dropped), never
 * more than `max`. Before layout (`available` ≤ 0, e.g. jsdom or a hidden
 * dialog) it falls back to `max`, so nothing disappears unmeasured. */
export function chipFitCount(widths: number[], available: number, gap: number, max: number) {
  const limit = Math.min(widths.length, max);
  if (limit === 0) return 0;
  if (available <= 0) return limit;
  let used = 0;
  let count = 0;
  for (const width of widths.slice(0, limit)) {
    const next = used + (count ? gap : 0) + width;
    if (next > available) break;
    used = next;
    count += 1;
  }
  return Math.max(1, count);
}
