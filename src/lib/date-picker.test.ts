import { describe, expect, it } from "vitest";
import {
  clampDay,
  datePickerGrid,
  dayForKey,
  formatPickerDay,
  isDayInRange,
  isIsoDay,
  shiftDayByMonths,
  shiftMonth,
} from "./date-picker";

describe("isIsoDay", () => {
  it("accepts real calendar days only", () => {
    expect(isIsoDay("2026-12-09")).toBe(true);
    expect(isIsoDay("2028-02-29")).toBe(true);
    expect(isIsoDay("2026-02-29")).toBe(false);
    expect(isIsoDay("2026-2-9")).toBe(false);
    expect(isIsoDay("")).toBe(false);
    expect(isIsoDay(undefined)).toBe(false);
  });
});

describe("datePickerGrid", () => {
  it("always returns six Monday-first weeks", () => {
    const grid = datePickerGrid("2026-12");
    expect(grid).toHaveLength(42);
    // Dec 1 2026 is a Tuesday, so the grid starts on Monday Nov 30.
    expect(grid[0]).toBe("2026-11-30");
    expect(grid[1]).toBe("2026-12-01");
    expect(grid[41]).toBe("2027-01-10");
  });

  it("starts on the 1st when the month begins on a Monday", () => {
    // June 1 2026 is a Monday.
    expect(datePickerGrid("2026-06")[0]).toBe("2026-06-01");
  });

  it("handles February in a leap year", () => {
    const grid = datePickerGrid("2028-02");
    expect(grid).toContain("2028-02-29");
    expect(grid).not.toContain("2028-01-30");
  });
});

describe("month arithmetic", () => {
  it("shifts month keys across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-05", -12)).toBe("2025-05");
  });

  it("clamps the day of month instead of overflowing", () => {
    expect(shiftDayByMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(shiftDayByMonths("2028-03-31", -1)).toBe("2028-02-29");
    expect(shiftDayByMonths("2026-12-09", 12)).toBe("2027-12-09");
  });
});

describe("range helpers", () => {
  it("treats missing or invalid bounds as open", () => {
    expect(isDayInRange("2026-12-09")).toBe(true);
    expect(isDayInRange("2026-12-09", "", "bad")).toBe(true);
    expect(isDayInRange("2026-12-09", "2026-12-10")).toBe(false);
    expect(isDayInRange("2026-12-09", undefined, "2026-12-08")).toBe(false);
  });

  it("clamps into the range", () => {
    expect(clampDay("2026-12-01", "2026-12-05")).toBe("2026-12-05");
    expect(clampDay("2026-12-31", undefined, "2026-12-20")).toBe("2026-12-20");
    expect(clampDay("2026-12-09", "2026-12-01", "2026-12-31")).toBe("2026-12-09");
  });
});

describe("dayForKey", () => {
  const day = "2026-12-09"; // a Wednesday

  it("moves by day and week", () => {
    expect(dayForKey(day, "ArrowLeft")).toBe("2026-12-08");
    expect(dayForKey(day, "ArrowRight")).toBe("2026-12-10");
    expect(dayForKey(day, "ArrowUp")).toBe("2026-12-02");
    expect(dayForKey(day, "ArrowDown")).toBe("2026-12-16");
  });

  it("jumps to the Monday-first week edges", () => {
    expect(dayForKey(day, "Home")).toBe("2026-12-07");
    expect(dayForKey(day, "End")).toBe("2026-12-13");
  });

  it("pages by month, or by year with Shift", () => {
    expect(dayForKey(day, "PageUp")).toBe("2026-11-09");
    expect(dayForKey(day, "PageDown")).toBe("2027-01-09");
    expect(dayForKey(day, "PageDown", true)).toBe("2027-12-09");
  });

  it("clamps to min/max and ignores other keys", () => {
    expect(dayForKey(day, "ArrowDown", false, undefined, "2026-12-12")).toBe("2026-12-12");
    expect(dayForKey(day, "PageUp", false, "2026-12-01")).toBe("2026-12-01");
    expect(dayForKey(day, "a")).toBeNull();
  });
});

describe("formatPickerDay", () => {
  it("formats in UTC so the day never shifts", () => {
    expect(formatPickerDay("2026-12-09", "en-CA", { month: "short", day: "numeric" })).toBe(
      "Dec 9",
    );
    expect(formatPickerDay("2026-12-01", "en-CA", { month: "long", year: "numeric" })).toBe(
      "December 2026",
    );
  });
});
