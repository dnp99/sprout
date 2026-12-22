import { expect, it } from "vitest";
import { windowLines } from "./virtual-window";

const heights = Array.from({ length: 100 }, (_, index) => (index % 5 === 0 ? 36 : 56));
const total = 20 * 36 + 80 * 56;

it("covers the viewport and its overscan with lines of mixed heights", () => {
  expect(windowLines(heights, 0, 560, 0)).toMatchObject({ start: 0, offset: 0, total });
  const view = windowLines(heights, 1000, 560, 100);
  expect(view.offset).toBe(heights.slice(0, view.start).reduce((a, b) => a + b, 0));
  expect(view.offset).toBeLessThanOrEqual(900);
  const bottom = view.offset + heights.slice(view.start, view.end).reduce((a, b) => a + b, 0);
  expect(bottom).toBeGreaterThanOrEqual(1660);
  expect(view.end - view.start).toBeLessThan(20);
});

it("still shows the end when the list shrank under the scroll position", () => {
  const view = windowLines(heights, 99999, 560, 0);
  expect(view.end).toBe(100);
  expect(view.start).toBeLessThan(100);
  expect(windowLines([], 500, 560, 0)).toEqual({ start: 0, end: 0, offset: 0, total: 0 });
});
