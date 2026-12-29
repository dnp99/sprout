import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ActivityRow } from "@/lib/bank-sync/activity";
import type { Transaction } from "@/lib/types";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key} ${values.count}`,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    money: (cents: number) => `$${cents / 100}`,
    txnDate: (value: string) => value.slice(0, 10),
    txnSearchDate: (value: string) => value.slice(0, 10),
  }),
}));
vi.mock("./DesktopTransactionRow", () => ({
  transactionGrid: () => "",
  RowArrow: () => null,
  TRANSACTION_ROW_HEIGHT: 56,
  DesktopTransactionRow: ({ txn, date }: { txn: Transaction; date?: string }) => (
    <p>{[txn.merchant, date].filter(Boolean).join(" ")}</p>
  ),
}));
import { DesktopTransactionList } from "./DesktopTransactionList";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const record = (merchant: string, date: string) =>
  ({ id: merchant, merchant, occurredAt: `${date}T12:00:00Z`, amountCents: -500 }) as Transaction;
const pending = [
  { id: "p", accountId: "a1", merchant: "Fuel Stop", amountCents: -4000, occurredOn: "2026-12-24" },
];
const render = (rows: ActivityRow[], over = {}) => {
  act(() =>
    root.render(
      <DesktopTransactionList
        rows={rows}
        pending={pending}
        byDate
        ascending={false}
        resetKey=""
        selected={new Set()}
        toggleOne={() => {}}
        toggleDay={() => {}}
        searchingAllDates={false}
        {...over}
      />,
    ),
  );
  return [...host.querySelectorAll("h2, p, .txrow")].map((node) => node.textContent);
};
const toggle = () => act(() => host.querySelector<HTMLButtonElement>("h2 button")!.click());
const past = record("Market", "2020-01-02");

it("keeps pending purchases under a closed Upcoming, with nothing to press inside", () => {
  expect(render([past])[0]).toBe("upcomingCount 1");
  expect(host.textContent).not.toContain("Fuel Stop");
  toggle();
  expect(host.querySelector(".txrow")?.textContent).toBe("Fuel Stop2026-12-24pending$-40");
  expect(host.querySelectorAll(".txrow button, .txrow input")).toHaveLength(0);
  // Oldest first puts Upcoming last.
  expect(render([past], { ascending: true }).slice(-2)[0]).toBe("upcomingCount 1");
});

it("shares Upcoming with later records, counting but not adding pending ones", () => {
  const rows = [record("Rent", "2999-01-01"), past];
  expect(render(rows)[0]).toBe("upcomingCount 2$5");
  toggle();
  expect(render(rows).slice(1, 3)).toEqual(["Fuel Stop2026-12-24pending$-40", "Rent 2999-01-01"]);
});

it("opens when nothing else is listed, and needs date order", () => {
  expect(render([])).toHaveLength(2);
  expect(render([past], { byDate: false })).toEqual(["Market 2020-01-02"]);
});

it("can start with pending purchases showing; days are selectable only while selecting", () => {
  expect(render([past], { startOpen: true }).slice(0, 2)).toEqual([
    "upcomingCount 1",
    "Fuel Stop2026-12-24pending$-40",
  ]);
  expect(host.querySelector("input")).toBeNull();
  render([past], { selecting: true });
  expect(host.querySelectorAll("input")).toHaveLength(1);
});

it("lists what a group holds by its day, adding to no total and with nothing to press", () => {
  const held = {
    id: "g",
    accountId: "a1",
    merchant: "Costco",
    amountCents: -9000,
    occurredOn: "2020-01-02",
    groupName: "🍁 Maple House",
  };
  // The day's total is the Personal record's alone, and its heading gives the date.
  const [heading, , row] = render([past, held], { pending: [] });
  expect(heading).toContain("$5");
  expect(heading).not.toContain("95");
  expect(row).toBe("🍁CostcoMaple House$-90");
  expect(host.querySelectorAll(".txrow button, .txrow input")).toHaveLength(0);
});
