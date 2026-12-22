import { expect, it } from "vitest";
import { searchLedger } from "@/lib/groups/search";
import type { GroupEntry } from "@/lib/groups/dto";
import { merchantSearch } from "./merchant-search";
import { filterTransactions } from "./search";
import type { Transaction } from "./types";

const finds = (query: string, merchant: string) => merchantSearch(query)(merchant);

it("ignores spaces, punctuation and accents in both directions", () => {
  expect(finds("farmboy", "Farm Boy #12")).toBe(true);
  expect(finds("Farm Boy", "FARMBOY")).toBe(true);
  expect(finds("cafe nerin", "Café-Nérin")).toBe(true);
  expect(finds("北京烤", "老北京烤鸭")).toBe(true);
});

it("keeps numbers, and never joins words for a very short search", () => {
  expect(finds("farm boy 12", "Farmboy 12")).toBe(true);
  expect(finds("farm boy 12", "Farmboy 7")).toBe(false);
  expect(finds("mb", "Farm Boy")).toBe(false);
  expect(finds("--", "Farm Boy")).toBe(false);
});

it("works the same in Personal and in groups", () => {
  const personal = [
    { merchant: "Farm Boy", categoryName: "Food", occurredAt: "2026-06-02T12:00:00Z" },
    { merchant: "Harbour Cafe", categoryName: "Food", occurredAt: "2026-06-02T12:00:00Z" },
  ] as Transaction[];
  expect(filterTransactions(personal, { query: "farmboy" })).toEqual([personal[0]]);
  const group = personal.map((row, index) => ({
    id: String(index),
    merchant: row.merchant,
    note: "",
    kind: "expense",
    occurredOn: "2026-06-02",
  })) as GroupEntry[];
  expect(searchLedger(group, "2026-06", { query: "farmboy" })).toEqual([group[0]]);
});
