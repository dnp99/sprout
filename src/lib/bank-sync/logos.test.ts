import { expect, it } from "vitest";
import { logosIn } from "./logos";
import type { PlaidTransaction } from "./plaid-api";

const purchase = (over: Partial<PlaidTransaction>) =>
  ({
    account_id: "chosen",
    date: "2026-12-05",
    authorized_date: null,
    merchant_name: "Farm Boy",
    logo_url: "https://logos.plaid.com/1.png",
    ...over,
  }) as PlaidTransaction;
const read = (...rows: Partial<PlaidTransaction>[]) =>
  Object.fromEntries(logosIn(rows.map(purchase), new Set(["chosen"]), "2026-12-01"));

it("keeps one logo per store, whatever its spelling", () => {
  expect(read({}, { merchant_name: "FARMBOY", logo_url: "https://logos.plaid.com/2.png" })).toEqual(
    {
      FARMBOY: "https://logos.plaid.com/1.png",
    },
  );
});

it("leaves out accounts and dates the person did not choose", () => {
  expect(read({ account_id: "other" })).toEqual({});
  expect(read({ date: "2026-11-30" })).toEqual({});
  expect(read({ authorized_date: "2026-11-30" })).toEqual({});
  expect(read({ merchant_name: null }, { logo_url: null }, { logo_url: undefined })).toEqual({});
});
