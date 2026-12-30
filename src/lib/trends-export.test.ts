import { expect, it } from "vitest";
import type { SpendingRecord } from "./overview-insights";
import { trendsCsv } from "./trends-export";
import { DEFAULT_TRENDS_FILTERS } from "./trends-page";
import type { Category } from "./types";

const row = (day: string, amountCents: number, extra: Partial<SpendingRecord> = {}) =>
  ({
    categoryId: "food",
    amountCents,
    isIncome: false,
    occurredAt: `${day}T12:00:00Z`,
    ...extra,
  }) as SpendingRecord;
const base = {
  transactions: [
    row("2026-09-20", -3000),
    row("2026-10-02", -1000, { categoryId: "coffee" }),
    row("2026-10-20", -500),
    row("2026-10-05", -9900, { categoryId: "rent" }),
    row("2026-10-01", 50000, { isIncome: true }),
  ],
  categories: [
    { id: "food", name: "Food" },
    { id: "coffee", name: "Coffee", parentId: "food" },
  ] as Category[],
  filters: DEFAULT_TRENDS_FILTERS,
  period: "month" as const,
  month: "2026-10",
};
const lastRows = (csv: string) => csv.split("\n").slice(-2);

it("exports everything without filters", () => {
  const { filename, csv } = trendsCsv(base);
  expect(filename).toBe("sprout-cash-flow-2026-05-to-2026-10.csv");
  expect(lastRows(csv)[1]).toBe("October 2026,500.00,114.00,386.00");
});

it("exports one category's spending, its subcategories included, without income or net", () => {
  const filters = { ...DEFAULT_TRENDS_FILTERS, category: "food" };
  const { filename, csv } = trendsCsv({ ...base, filters });
  expect(filename).toBe("sprout-spending-2026-05-to-2026-10.csv");
  expect(csv.split("\n")[0]).toBe("Month,Expenses");
  expect(lastRows(csv)).toEqual(["September 2026,30.00", "October 2026,15.00"]);
});

it("cuts the chosen month at its last counted day and leaves earlier months whole", () => {
  const filters = { ...DEFAULT_TRENDS_FILTERS, category: "food", throughDate: "2026-10-15" };
  const { csv } = trendsCsv({ ...base, filters });
  expect(lastRows(csv)).toEqual(["September 2026,30.00", "October 2026,10.00"]);
});
