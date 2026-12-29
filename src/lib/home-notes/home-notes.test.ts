import { expect, it } from "vitest";
import english from "@/messages/en-CA.json";
import { frequentSpots, recentWindow } from "../places";
import type { Category, Transaction } from "../types";
import extra from "./extra-lines.json";
import { noteFacts, type NoteInput, type NoteKind } from "./facts";
import { groupNoteFacts } from "./group-facts";
import { chooseNote, emptyHistory, recordNote, type NoteHistory } from "./history";
import { isFixedCost, isSensitive } from "./sensitive";

/** Lines added by `npm run notes:ideas`, on top of the original ones. */
const approved = (lines: Record<string, string[]>) => Object.values(lines).flat().length;
const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  name,
  emoji: "",
  color: "#000000",
  monthlyBudgetCents: 0,
  spentCents: 0,
  ...extra,
});
const dining = category("dining", "Dining");
const groceries = category("groceries", "Groceries", { monthlyBudgetCents: 40000 });
const health = category("health", "Healthcare");
let next = 0;
function buy(date: string, dollars: number, extra: Partial<Transaction> = {}): Transaction {
  return {
    id: `t${next++}`,
    merchant: "Corner Bakery",
    emoji: "",
    categoryId: "dining",
    categoryName: "Dining",
    amountCents: -dollars * 100,
    method: "",
    status: "posted",
    dateLabel: "",
    occurredAt: `${date}T12:00:00.000Z`,
    createdAt: `${date}T12:00:00.000Z`,
    isIncome: false,
    ...extra,
  };
}
const days = (month: string, ...list: number[]) =>
  list.map((day) => `${month}-${String(day).padStart(2, "0")}`);
const facts = (input: Partial<NoteInput>) =>
  noteFacts({
    transactions: [],
    categories: [dining, groceries, health],
    budgetCents: 0,
    today: "2026-06-20",
    visits: [],
    ...input,
  });
const find = (input: Partial<NoteInput>, kind: NoteKind) =>
  facts(input).find((fact) => fact.kind === kind);

it("says nothing without history", () => expect(facts({})).toEqual([]));

it("names a spot after four visits, counting a day once", () => {
  const visits = days("2026-06", 2, 5, 9).map((day) => buy(day, 6));
  expect(find({ transactions: [...visits, buy("2026-06-09", 3)] }, "spot")).toBeUndefined();
  expect(find({ transactions: [...visits, buy("2026-06-12", 6)] }, "spot")).toMatchObject({
    place: "Corner Bakery",
    count: 4,
  });
});

it("counts a spot like the Frequent spots card, over 30 days", () => {
  const transactions = [
    buy("2026-05-21", 6), // one day too old
    ...["2026-05-22", "2026-05-30", "2026-06-02", "2026-06-09"].map((day) => buy(day, 6)),
    buy("2026-06-12", 6, { groupLink: {} as Transaction["groupLink"] }),
  ];
  const window = recentWindow(new Date("2026-06-20T12:00:00"));
  const [card] = frequentSpots(transactions, { ...window, limit: 1 });
  expect(card.visits).toBe(5);
  expect(find({ transactions }, "spot")?.count).toBe(card.visits);
});

it("never jokes about private or uncategorized places", () => {
  const visits = (extra: Partial<Transaction>) =>
    days("2026-06", 2, 5, 9, 12).map((day) => buy(day, 6, extra));
  for (const extra of [
    { categoryId: "health", categoryName: "Healthcare" },
    { merchant: "Maple Pharmacy" },
    { categoryId: null, categoryName: "Uncategorized" },
  ])
    expect(find({ transactions: visits(extra) }, "spot")).toBeUndefined();
});

it.each([
  ["Medication", true],
  ["Dr. Rivera", true],
  ["LCBO", true],
  ["Gifts", true],
  ["Kids", true],
  ["医疗", true],
  ["Dining Out", false],
  ["Coffee & Tea", false],
  ["Barber", false],
  ["Donuts", false],
  ["Drive-in", false],
  ["Taxis & Rideshare", false],
  ["餐饮", false],
])("treats %s as sensitive: %s", (name, expected) => expect(isSensitive(name)).toBe(expected));

it("leaves fixed costs out", () => {
  expect(isFixedCost("Rent")).toBe(true);
  expect(isFixedCost("Groceries")).toBe(false);
});

const lastMonth = days("2026-05", 1, 3, 5, 8, 10, 12, 15, 18, 28).map((day) => buy(day, 20));
const thisMonth = days("2026-06", 3, 8, 12, 15, 19).map((day, i) =>
  buy(day, 12.5, { merchant: `Place ${i}` }),
);

it("compares through the same day of last month, in whole dollars", () => {
  const transactions = [...lastMonth, ...thisMonth];
  // $160 through May 20 (May 28 is left out) against $62.50.
  expect(find({ transactions }, "totalDown")).toMatchObject({ amountCents: 9700 });
  expect(find({ transactions }, "categoryDown")).toMatchObject({
    category: "Dining",
    amountCents: 9700,
    lines: expect.arrayContaining(["categoryDown1"]),
  });
});

it("does not mistake a month that stopped being logged for a saving", () => {
  const stale = [...lastMonth, ...thisMonth.filter((row) => row.occurredAt < "2026-06-13")];
  expect(find({ transactions: stale }, "totalDown")).toBeUndefined();
});

it("keeps only encouragement for logging when over budget", () => {
  const streak = days("2026-06", 16, 17, 18, 19, 20).map((day) => buy(day, 50));
  const kinds = facts({ transactions: [...lastMonth, ...streak], budgetCents: 10000 }).map(
    (fact) => fact.kind,
  );
  expect(kinds).toEqual(["streak"]);
});

it("praises a kept budget only for a finished, tracked month", () => {
  const input = { transactions: lastMonth, budgetCents: 20000, today: "2026-06-03" };
  expect(find(input, "budgetKept")).toMatchObject({ amountCents: 2000 });
  expect(
    find({ ...input, budgetFor: () => ({ poolCents: 19000, budgets: {} }) }, "budgetKept"),
  ).toMatchObject({ amountCents: 1000 });
  expect(find({ ...input, today: "2026-06-15" }, "budgetKept")).toBeUndefined();
  expect(find({ ...input, transactions: lastMonth.slice(0, 4) }, "budgetKept")).toBeUndefined();
});

it("counts finished months under a category budget", () => {
  const month = (key: string, dollars: number) =>
    buy(`${key}-10`, dollars, { categoryId: "groceries", categoryName: "Groceries" });
  const under = [month("2026-05", 300), month("2026-04", 390), month("2026-03", 100)];
  const input = { transactions: [...under, month("2026-02", 500)], today: "2026-06-02" };
  expect(find(input, "budgetStreak")).toMatchObject({ category: "Groceries", count: 3 });
  expect(find({ ...input, transactions: under.slice(0, 2) }, "budgetStreak")).toBeUndefined();
  // April's own budget was smaller than what April spent.
  const budgetFor = (key: string) => ({
    poolCents: 0,
    budgets: { groceries: key === "2026-04" ? 30000 : 40000 },
  });
  expect(find({ ...input, budgetFor }, "budgetStreak")).toBeUndefined();
});

it("judges a parent's streak by its whole family", () => {
  const streak = (extraCents: number, spent: number) =>
    find(
      {
        categories: [
          category("dining", "Dining", { monthlyBudgetCents: 30000 }),
          category("cafe", "Cafés", { parentId: "dining", monthlyBudgetCents: extraCents }),
        ],
        transactions: ["2026-05", "2026-04", "2026-03"].flatMap((month) => [
          buy(`${month}-10`, 100),
          buy(`${month}-11`, spent, { categoryId: "cafe", categoryName: "Cafés" }),
        ]),
        today: "2026-06-02",
      },
      "budgetStreak",
    );
  expect(streak(0, 200)).toMatchObject({ category: "Dining", count: 3 });
  expect(streak(0, 201)).toBeUndefined();
  // A subcategory's own amount adds to the parent's.
  expect(streak(10000, 300)).toMatchObject({ category: "Dining", count: 3 });
  expect(streak(10000, 301)).toBeUndefined();
});

it("calls it a quiet spell only with proof the person was around", () => {
  const input = { transactions: [buy("2026-06-15", 10)] };
  expect(find(input, "quiet")).toBeUndefined();
  expect(find({ ...input, visits: ["2026-06-17", "2026-06-18"] }, "quiet")).toMatchObject({
    count: 4,
  });
});

it("welcomes back after a week, unless something was logged meanwhile", () => {
  const input = { visits: ["2026-06-11"], transactions: [buy("2026-06-01", 10)] };
  expect(find(input, "away")).toMatchObject({ count: 9 });
  expect(find({ ...input, transactions: [buy("2026-06-14", 10)] }, "away")).toBeUndefined();
});

it("marks milestones from what was logged, not when it was spent", () => {
  const rows = Array.from({ length: 104 }, () => buy("2026-06-01", 1));
  expect(find({ transactions: rows }, "milestone")).toMatchObject({ once: "records100" });
});

it("has wording for every line a fact can use, and no spare lines", () => {
  const source = Object.keys(english.homeNotes.lines);
  expect(source).toHaveLength(40 + approved(extra.personal));
  const spot = days("2026-06", 2, 5, 9, 12).map((day) => buy(day, 6));
  for (const fact of facts({ transactions: [...lastMonth, ...thisMonth, ...spot] }))
    for (const line of fact.lines) expect(source).toContain(line);
});

it("gives groups their own jokes, and only ones their data can back up", () => {
  const spots = days("2026-06", 2, 5, 9, 12).map((day) => buy(day, 6));
  const input = {
    categories: [dining, groceries, health],
    budgetCents: 100000,
    today: "2026-06-20",
    visits: ["2026-06-01"],
  };
  const june = groupNoteFacts({ ...input, transactions: [...lastMonth, ...thisMonth, ...spots] });
  expect(june.map((fact) => fact.kind).sort()).toEqual(["categoryDown", "spot", "totalDown"]);
  const lines = Object.keys(english.homeNotes.groupLines);
  expect(lines).toHaveLength(30 + approved(extra.group));
  for (const fact of june) for (const line of fact.lines) expect(lines).toContain(line);
  // Group budgets are saved per month, so a finished month can't be judged by this one's.
  const start = { ...input, transactions: lastMonth, today: "2026-06-03" };
  expect(noteFacts(start).map((fact) => fact.kind)).toContain("budgetKept");
  expect(groupNoteFacts(start).map((fact) => fact.kind)).not.toContain("budgetKept");
  // Over budget, spending jokes stop here too.
  const over = { ...input, budgetCents: 100, transactions: [...lastMonth, ...spots] };
  expect(groupNoteFacts(over)).toEqual([]);
});

const spot = { kind: "spot" as const, lines: ["spot1", "spot2"], place: "A", count: 4 };
const streak = { kind: "streak" as const, lines: ["streak1"], count: 6 };

it("keeps one note all day and drops it once dismissed", () => {
  const first = chooseNote([spot], emptyHistory(), "2026-06-20", "alex")!;
  const history = recordNote(emptyHistory(), "2026-06-20", first);
  const later = chooseNote([streak, { ...spot, count: 5 }], history, "2026-06-20", "alex");
  expect(later).toMatchObject({ line: first.line, fact: { count: 5 } });
  expect(chooseNote([streak], history, "2026-06-20", "alex")).toBeNull();
  expect(
    chooseNote([spot], { ...history, dismissed: "2026-06-20" }, "2026-06-20", "alex"),
  ).toBeNull();
});

it("takes turns between kinds and rests a line for three weeks", () => {
  const history: NoteHistory = {
    ...emptyHistory(),
    shown: [
      { date: "2026-06-10", kind: "spot", line: "spot1" },
      { date: "2026-06-19", kind: "streak", line: "streak1" },
    ],
  };
  expect(chooseNote([streak, spot], history, "2026-06-20", "alex")?.line).toBe("spot2");
  expect(chooseNote([streak], history, "2026-06-25", "alex")).toBeNull();
});

it("celebrates a milestone once and stores no spending details", () => {
  const fact = { kind: "milestone" as const, lines: ["year1"], once: "year1" };
  const note = chooseNote([spot, fact], emptyHistory(), "2026-06-20", "alex")!;
  expect(note.line).toBe("year1");
  const history = recordNote(emptyHistory(), "2026-06-20", note);
  expect(chooseNote([fact], history, "2026-06-21", "alex")).toBeNull();
  const saved = recordNote(emptyHistory(), "2026-06-20", { fact: spot, line: "spot1" });
  expect(Object.keys(saved.shown[0]).sort()).toEqual(["date", "kind", "line"]);
});
