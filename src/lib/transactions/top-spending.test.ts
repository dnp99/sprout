import { expect, it } from "vitest";
import { topSpending } from "./top-spending";

const row = (categoryId: string | null, spentCents: number) => ({ categoryId, spentCents });

it("adds up each category, largest first, letting repayments reduce it", () => {
  const rows = [
    row("food", 1000),
    row("home", 5000),
    row("food", 2500),
    row("home", -2000),
    row(null, 400),
  ];
  expect(topSpending(rows)).toEqual([row("food", 3500), row("home", 3000), row(null, 400)]);
  expect(topSpending(rows, 1)).toEqual([row("food", 3500)]);
  expect(topSpending(rows, 1, "home")).toEqual([row("food", 3500), row("home", 3000)]);
});

it("leaves out categories with nothing spent", () => {
  expect(topSpending([row("food", 900), row("food", -900), row("pay", 0)])).toEqual([]);
});
