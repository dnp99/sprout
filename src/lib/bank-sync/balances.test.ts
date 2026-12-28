import { describe, expect, it } from "vitest";
import { accountKind, accountNames, listAccounts, totalBalance } from "./account-list";
import { toBalanceCents } from "./balances";
import type { PlaidAccount } from "./plaid-api";

const cents = (current: number | null | undefined, currency: string | null = "CAD") =>
  toBalanceCents({ balances: { current, iso_currency_code: currency } } as PlaidAccount);

describe("bank balances", () => {
  it("keep the bank's sign and round to whole cents", () => {
    expect([cents(1500.29), cents(-20), cents(0.1 + 0.2)]).toEqual([150029, -2000, 30]);
    expect(Object.is(cents(-0), 0)).toBe(true);
  });

  it("are unknown rather than zero when the bank gives none we can use", () => {
    expect([cents(null), cents(undefined), cents(5, "USD"), cents(5, null)]).toEqual(
      Array(4).fill(null),
    );
    expect(cents(1e9)).toBeNull();
  });

  it("add up only when every one is known", () => {
    const account = (balanceCents: number | null) => ({ balanceCents }) as never;
    expect(totalBalance([account(1000), account(-250)])).toBe(750);
    expect(totalBalance([account(1000), account(null)])).toBeNull();
    expect(totalBalance([])).toBeNull();
  });
});

describe("kinds of account", () => {
  const account = (id: string, subtype: string | null, name = id, type = "depository") =>
    ({ id, name, mask: `00${id}`, type, subtype }) as never;

  it("follow what the bank reported, and stay general when it did not say", () => {
    const kind = (subtype: string | null, type = "depository") =>
      accountKind({ type: type as "credit", subtype });
    expect(["checking", "savings", "gic", "prepaid", null].map((s) => kind(s))).toEqual([
      "chequing",
      "savings",
      "savings",
      "cash",
      "cash",
    ]);
    expect(kind("credit card", "credit")).toBe("cards");
  });

  it("set the order, and same-named accounts are told apart", () => {
    const accounts = [
      account("1", "credit card", "Visa", "credit"),
      account("2", "savings", "Main"),
      account("3", "checking", "Main"),
    ];
    const listed = listAccounts({ enabled: true, connections: [{ accounts } as never] });
    expect(listed.map(({ id }) => id)).toEqual(["3", "2", "1"]);
    expect([...accountNames(listed).values()]).toEqual(["Main 003", "Main 002", "Visa"]);
  });
});
