import { describe, expect, it } from "vitest";
import { totalBalance } from "./account-list";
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
