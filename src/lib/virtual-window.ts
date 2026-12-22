/** The slice of a long list worth rendering, for lines of differing heights.
 * `offset` is where the slice starts; `total` keeps the scrollbar honest. */
export function windowLines(
  heights: number[],
  scrollTop: number,
  viewport: number,
  overscan: number,
): { start: number; end: number; offset: number; total: number } {
  const total = heights.reduce((sum, height) => sum + height, 0);
  // A shrinking list can leave the scroll position past its end for a frame.
  const top = Math.min(scrollTop, Math.max(0, total - viewport));
  let start = 0;
  let offset = 0;
  while (start < heights.length && offset + heights[start] <= top - overscan) {
    offset += heights[start];
    start += 1;
  }
  let end = start;
  let bottom = offset;
  while (end < heights.length && bottom < top + viewport + overscan) {
    bottom += heights[end];
    end += 1;
  }
  return { start, end, offset, total };
}
