import { describe, expect, it } from "vitest";
import { earliestStart, isValidStart, latestStart, pickAccounts, toChoice } from "./accounts";
import type { PlaidAccount } from "./plaid-api";

const account = (id: string, type = "depository", currency: string | null = "CAD") =>
  ({
    account_id: id,
    name: id,
    mask: "1234",
    type,
    subtype: null,
    balances: { iso_currency_code: currency },
  }) satisfies PlaidAccount;

describe("bank account choices", () => {
  it("offers CAD everyday accounts and explains the rest", () => {
    expect(toChoice(account("chequing")).unavailable).toBeNull();
    expect(toChoice(account("visa", "credit")).unavailable).toBeNull();
    expect(toChoice(account("us", "depository", "USD")).unavailable).toBe("currency");
    expect(toChoice(account("unstated", "depository", null)).unavailable).toBe("currency");
    expect(toChoice(account("mortgage", "loan")).unavailable).toBe("type");
  });

  it("accepts only accounts the bank offered and Sprout can sync", () => {
    const offered = [account("a"), account("b"), account("usd", "depository", "USD")];
    expect(pickAccounts(offered, ["b"])?.map((a) => a.account_id)).toEqual(["b"]);
    for (const bad of [[], ["usd"], ["a", "unknown"], [1], "a", null])
      expect(pickAccounts(offered, bad)).toBeNull();
  });

  it("refuses an account that another sign-in already syncs", () => {
    const offered = [account("chequing"), account("savings")];
    const connected = { name: "chequing", type: "depository", mask: "1234" };
    expect(offered.map((a) => toChoice(a, [connected]).unavailable)).toEqual(["connected", null]);
    expect(pickAccounts(offered, ["chequing"], [connected])).toBeNull();
    expect(pickAccounts(offered, ["savings"], [connected])).toHaveLength(1);
    for (const other of [{ mask: "9" }, { mask: null }, { type: "credit" }])
      expect(toChoice(offered[0], [{ ...connected, ...other }]).unavailable).toBeNull();
    // Without digits, the same name at the same bank is the best evidence there is.
    const bare = { ...offered[0], mask: null };
    expect(toChoice(bare, [{ ...connected, mask: null }]).unavailable).toBe("connected");
  });

  it("limits the start date to the history Plaid was asked for, and the near future", () => {
    const today = "2026-12-24";
    expect(earliestStart(today)).toBe("2026-09-25");
    expect(latestStart(today)).toBe("2027-03-24");
    for (const ok of [today, "2027-01-01", "2027-03-24"])
      expect(isValidStart(ok, today)).toBe(true);
    expect(isValidStart("2026-09-25", today)).toBe(true);
    for (const bad of ["2026-09-24", "2027-03-25", "2026-11-31", "today", null])
      expect(isValidStart(bad, today)).toBe(false);
  });
});
