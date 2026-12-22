import { describe, expect, it } from "vitest";
import { DEMO_BUDGET_CENTS, DEMO_EXAMPLES, DEMO_START, demoBudget, readDemoEntry } from "./demo";

const read = (text: string) => {
  const result = readDemoEntry(text, 9);
  if ("hint" in result) throw new Error(result.hint);
  return result.entry;
};

describe("landing demo", () => {
  it("reads every example it suggests", () => {
    for (const text of DEMO_EXAMPLES) expect(read(text).amountCents).not.toBe(0);
    expect(read("coffee 4.50")).toMatchObject({
      merchant: "Coffee",
      category: "Coffee",
      amountCents: -450,
      day: "Today",
    });
    expect(read("bus pass yesterday 31")).toMatchObject({
      category: "Transport",
      day: "Yesterday",
    });
    expect(read("got paid 3200")).toMatchObject({ category: "Income", amountCents: 320000 });
  });
  it("asks for an amount instead of guessing", () => {
    expect(readDemoEntry("coffee", 1)).toHaveProperty("hint");
    expect(readDemoEntry("", 1)).toHaveProperty("hint");
    expect(readDemoEntry("yacht 900000000", 1)).toHaveProperty("hint");
  });
  it("lowers what's left for expenses but not income", () => {
    const start = demoBudget(DEMO_START);
    expect(start.spentCents + start.leftCents).toBe(DEMO_BUDGET_CENTS);
    expect(demoBudget([read("coffee 4.50"), ...DEMO_START]).leftCents).toBe(start.leftCents - 450);
    expect(demoBudget([read("got paid 3200"), ...DEMO_START]).leftCents).toBe(start.leftCents);
  });
  it("goes negative over budget while the bar stays full", () => {
    const over = demoBudget([read("rent 5000"), ...DEMO_START]);
    expect(over.leftCents).toBeLessThan(0);
    expect(over.usedPercent).toBe(100);
  });
});
