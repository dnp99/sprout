import { expect, it } from "vitest";
import { filterTransactions } from "@/lib/search";
import type { Transaction } from "@/lib/types";
import { mobileViewFilters, readMobileView } from "@/lib/views/mobile";
import { emptyFilterDraft } from "./filter-draft";
import { originMatch } from "./origin";

const row = (id: string, account?: string) =>
  ({
    id,
    merchant: id,
    amountCents: -100,
    occurredAt: "2026-12-01T12:00:00.000Z",
    ...(account && { bankAccount: { id: account, name: account, mask: null } }),
  }) as Transaction;
const rows = [row("typed"), row("groceries", "chequing"), row("fuel", "visa"), row("old", "gone")];
const status = {
  enabled: true,
  connections: [
    { id: "maple", accounts: [{ id: "chequing" }, { id: "visa" }] },
    { id: "harbour", accounts: [{ id: "savings" }] },
  ],
} as never;
const shown = (origin: string, banks = status) =>
  filterTransactions(rows, { origin: originMatch(origin, banks) }).map(({ id }) => id);

it("keeps records from any bank, none, one bank or one account", () => {
  expect(shown("all")).toEqual(["typed", "groceries", "fuel", "old"]);
  expect(shown("manual")).toEqual(["typed"]);
  // Including an account whose bank was disconnected later.
  expect(shown("bank")).toEqual(["groceries", "fuel", "old"]);
  expect(shown("bank:maple")).toEqual(["groceries", "fuel"]);
  expect(shown("bank:harbour")).toEqual([]);
  expect(shown("account:visa")).toEqual(["fuel"]);
});

it("shows nothing, rather than everything, for a bank that is gone", () => {
  expect(shown("bank:former")).toEqual([]);
  expect(shown("bank:maple", null as never)).toEqual([]);
});

it("is remembered by a saved view, and absent from older ones", () => {
  const saved = mobileViewFilters({ ...emptyFilterDraft, origin: "bank:maple" }, "");
  expect(readMobileView(saved, "date:desc").draft.origin).toBe("bank:maple");
  expect(readMobileView({}, "date:desc").draft.origin).toBe("all");
});
