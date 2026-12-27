import { describe, expect, it } from "vitest";
import {
  clearlyGroupExpense,
  decideNew,
  pairWithEarlier,
  possibleMatches,
  sameMerchant,
  type Candidate,
  type Decision,
} from "./match";

const bank = (id: string, over: Partial<Parameters<typeof decideNew>[0][number]> = {}) => ({
  plaidTransactionId: id,
  merchant: "Corner Cafe",
  amountCents: -1000,
  occurredOn: "2026-12-10",
  excludeFromBudget: false,
  ...over,
});
const entry = (id: string, over: Partial<Candidate> = {}): Candidate => ({
  id,
  type: "entry",
  merchant: "Corner Cafe",
  amountCents: -1000,
  occurredOn: "2026-12-10",
  groupName: null,
  ...over,
});
const expense = (id: string, over: Partial<Candidate> = {}) =>
  entry(id, { type: "expense", groupName: "Maple House", ...over });
const describeDecision = (decision: Decision | undefined) =>
  decision?.type === "link" ? decision.transactionId : decision?.type;
const decide = (banks: ReturnType<typeof bank>[], candidates: Candidate[]) => {
  const decisions = decideNew(banks, candidates);
  return banks.map((b) => describeDecision(decisions.get(b.plaidTransactionId)));
};

describe("sameMerchant", () => {
  it.each([
    ["Costco", "COSTCO WHOLESALE #54", true],
    ["Café Olé", "cafe ole", true],
    ["Dinner", "Lakeside Grill", false],
    // Too short to mean anything inside a longer name.
    ["A&", "Aroma", false],
    ["1234", "5678", false],
  ])("%s / %s", (a, b, same) => expect(sameMerchant(a, b)).toBe(same));
});

describe("decideNew", () => {
  it("links the one obvious match, up to four days away", () => {
    expect(decide([bank("b")], [entry("e", { occurredOn: "2026-12-06" })])).toEqual(["e"]);
    expect(decide([bank("b")], [entry("e", { occurredOn: "2026-12-05" })])).toEqual(["add"]);
  });

  it("adds what matches nothing, whatever its sign", () => {
    expect(decide([bank("b")], [])).toEqual(["add"]);
    expect(decide([bank("b")], [entry("e", { amountCents: 1000 })])).toEqual(["add"]);
  });

  it("asks when the merchant differs or several days could be meant", () => {
    expect(decide([bank("b")], [entry("e", { merchant: "Snack" })])).toEqual(["ask"]);
    expect(
      decide(
        [bank("b")],
        [entry("e1", { occurredOn: "2026-12-09" }), entry("e2", { occurredOn: "2026-12-11" })],
      ),
    ).toEqual(["ask"]);
  });

  it("pairs a daily habit with its own day, whatever the order", () => {
    const days = ["2026-12-09", "2026-12-10", "2026-12-11"];
    expect(
      decide(
        days.map((occurredOn) => bank(occurredOn, { occurredOn })),
        [...days].reverse().map((occurredOn) => entry(`e${occurredOn}`, { occurredOn })),
      ),
    ).toEqual(days.map((day) => `e${day}`));
  });

  it("lets one entry stand for only one bank transaction", () => {
    expect(decide([bank("b1"), bank("b2")], [entry("e")])).toEqual(["e", "add"]);
    expect(decide([bank("b1"), bank("b2")], [entry("e1"), entry("e2")])).toEqual(["e1", "e2"]);
  });

  it("asks about a tip of up to 30%, only for the same place", () => {
    const typed = entry("e", { amountCents: -1000 });
    expect(decide([bank("b", { amountCents: -1300 })], [typed])).toEqual(["ask"]);
    expect(decide([bank("b", { amountCents: -1301 })], [typed])).toEqual(["add"]);
    expect(decide([bank("b", { amountCents: -900 })], [typed])).toEqual(["add"]);
    expect(decide([bank("b", { amountCents: -1200, merchant: "Other" })], [typed])).toEqual([
      "add",
    ]);
  });

  it("asks about group money, never settling it alone", () => {
    expect(decide([bank("b")], [expense("g")])).toEqual(["ask"]);
    // A tip is only guessed for the person's own entries.
    expect(decide([bank("b", { amountCents: -1200 })], [expense("g")])).toEqual(["add"]);
  });

  it("does not ask about moves that count toward nothing", () => {
    const transfer = bank("b", { excludeFromBudget: true, merchant: "Transfer" });
    expect(decide([transfer], [entry("e"), expense("g")])).toEqual(["add"]);
    expect(decide([transfer], [entry("e", { merchant: "Transfer" })])).toEqual(["e"]);
  });
});

describe("possibleMatches", () => {
  it("puts the likeliest first", () => {
    const found = possibleMatches(bank("b", { amountCents: -1200 }), [
      entry("tip"),
      entry("other", { amountCents: -1200, merchant: "Snack" }),
      entry("near", { amountCents: -1200, occurredOn: "2026-12-12" }),
      entry("same", { amountCents: -1200 }),
    ]);
    expect(found.map((match) => match.id)).toEqual(["same", "near", "other", "tip"]);
  });
});

describe("pairWithEarlier", () => {
  const placed = (occurredOn: string, over = {}) => ({
    accountId: "visa",
    amountCents: -1000,
    occurredOn,
    ...over,
  });

  it("continues each earlier record once, nearest day first", () => {
    const fresh = [placed("2026-12-10"), placed("2026-12-10")];
    const near = placed("2026-12-11");
    const pairs = pairWithEarlier(fresh, [
      { record: placed("2026-12-13"), maxDays: 2 },
      { record: near, maxDays: 2 },
    ]);
    expect([...pairs]).toEqual([[fresh[0], near]]);
  });

  it("needs the same account and amount", () => {
    const others = [
      placed("2026-12-10", { accountId: "x" }),
      placed("2026-12-10", { amountCents: 1 }),
    ];
    expect(
      pairWithEarlier(
        [placed("2026-12-10")],
        others.map((record) => ({ record, maxDays: 4 })),
      ).size,
    ).toBe(0);
  });
});

describe("clearlyGroupExpense", () => {
  const clear = (over = {}, matches = [expense("g")], others: ReturnType<typeof bank>[] = []) =>
    clearlyGroupExpense(bank("b", over), matches, [bank("b", over), ...others]);

  it("needs one group expense, at the same place", () => {
    expect(clear()).toBe(true);
    expect(clear({}, [])).toBe(false);
    expect(clear({}, [expense("g"), expense("g2")])).toBe(false);
    expect(clear({}, [entry("e")])).toBe(false);
    expect(clear({}, [entry("r", { type: "repayment" })])).toBe(false);
    expect(clear({ merchant: "Snack" })).toBe(false);
  });

  it("leaves refunds to be answered alone", () => {
    expect(clear({ amountCents: 1000 }, [expense("g", { amountCents: 1000 })])).toBe(false);
  });

  it("is in doubt when another purchase could be the same expense", () => {
    expect(clear({}, undefined, [bank("b2", { occurredOn: "2026-12-12" })])).toBe(false);
    expect(clear({}, undefined, [bank("b2", { occurredOn: "2026-12-20" })])).toBe(true);
    expect(clear({}, undefined, [bank("b2", { merchant: "Snack" })])).toBe(true);
  });
});
