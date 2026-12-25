import { expect, it } from "vitest";
import en from "@/messages/en-CA.json";
import type { Category, Transaction } from "../types";
import { importJoke } from "./import-joke";

const categories = [
  { id: "dining", name: "Dining" },
  { id: "groceries", name: "Groceries" },
  { id: "health", name: "Healthcare" },
] as Category[];
let next = 0;
const row = (merchant: string, categoryId = "groceries", extra: Partial<Transaction> = {}) =>
  ({
    id: `r${next++}`,
    merchant,
    emoji: "",
    categoryId,
    categoryName: categories.find(({ id }) => id === categoryId)?.name ?? "",
    amountCents: -100 * next,
    occurredAt: "2024-03-05T12:00:00.000Z",
    isIncome: false,
    ...extra,
  }) as Transaction;
const many = (count: number, merchant: string, categoryId?: string) =>
  Array.from({ length: count }, () => row(merchant, categoryId));
const joke = (imported: Transaction[], extra = {}) =>
  importJoke({
    imported,
    transactions: imported,
    categories,
    budgetCents: 0,
    today: "2026-06-20",
    seed: "alex",
    ...extra,
  });
/** Either joke is fair, so look at all the ones a file can lead to. */
const jokes = (imported: Transaction[], extra = {}) =>
  ["a", "b", "c", "d", "e", "f"].map((seed) => joke(imported, { seed, ...extra }));

it("counts one place or category among the imported rows, however old", () => {
  const rows = [...many(4, "Corner Bakery", "dining"), ...many(6, "Maple Market")];
  const older = many(9, "Corner Bakery", "dining");
  const found = jokes(rows, { transactions: [...rows, ...older] });
  expect(found).toContainEqual(
    expect.objectContaining({ total: 10, place: "Maple Market", count: 6 }),
  );
  expect(found).toContainEqual(expect.objectContaining({ category: "Groceries", count: 6 }));
  expect(JSON.stringify(found)).not.toContain("Corner Bakery");
});

it("waits until every expense has a category", () => {
  const rows = many(6, "Maple Market");
  const open = { ...rows[0], categoryId: undefined } as unknown as Transaction;
  expect(joke(rows, { transactions: [open, ...rows.slice(1)] })).toBe("wait");
  const pay = { ...open, isIncome: true };
  expect(joke(rows, { transactions: [pay, ...rows.slice(1)] })).toMatchObject({ total: 6 });
});

it("never names private spending", () => {
  const found = jokes([...many(6, "Lakeside Dental", "health"), ...many(2, "Maple Market")]);
  for (const item of found) expect(item).toEqual({ line: expect.stringMatching(/^any/), total: 8 });
  expect(JSON.stringify(jokes(many(6, "Lakeside Pharmacy")))).not.toContain("Pharmacy");
});

it("keeps to sorting, not spending, when over budget", () => {
  const rows = many(6, "Maple Market");
  const now = row("Rent", "groceries", { occurredAt: "2026-06-02T12:00:00.000Z", amountCents: -9 });
  const input = { transactions: [...rows, now], budgetCents: 5 };
  expect(jokes(rows, input).every((item) => JSON.stringify(item).includes('"any'))).toBe(true);
});

it("says nothing about a handful of rows, or rows that are gone", () => {
  expect(joke(many(4, "Maple Market"))).toBeNull();
  expect(joke(many(6, "Maple Market"), { transactions: [] })).toBeNull();
});

it("has wording for every line it can choose, in both ledgers", () => {
  const { importLines, groupImportLines } = en.homeNotes;
  const names = ["spot1", "spot4", "category1", "category3", "any1", "any3"];
  for (const lines of [importLines, groupImportLines]) {
    expect(Object.keys(lines)).toHaveLength(10);
    for (const name of names) expect(lines).toHaveProperty(name);
  }
});
