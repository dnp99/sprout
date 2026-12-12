import { describe, expect, it } from "vitest";
import { chipFitCount } from "./chip-fit";

describe("chipFitCount", () => {
  it("counts the chips that fit fully on one line, gaps included", () => {
    // 100 + 8 + 100 = 208 fits; a third needs 316.
    expect(chipFitCount([100, 100, 100], 250, 8, 10)).toBe(2);
    expect(chipFitCount([100, 100, 100], 316, 8, 10)).toBe(3);
    expect(chipFitCount([100, 100, 100], 315, 8, 10)).toBe(2);
  });

  it("caps at max", () => {
    expect(chipFitCount([50, 50, 50, 50], 1000, 8, 3)).toBe(3);
  });

  it("keeps at least one chip, and none when there are none", () => {
    expect(chipFitCount([400], 200, 8, 3)).toBe(1);
    expect(chipFitCount([], 200, 8, 3)).toBe(0);
  });

  it("falls back to max before layout", () => {
    expect(chipFitCount([0, 0, 0, 0], 0, 8, 3)).toBe(3);
  });
});
