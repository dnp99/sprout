import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { Transaction } from "@/lib/types";
import { Trends as DesktopTrends } from "@/components/web/views/Trends";
import { Trends as MobileTrends } from "@/components/mobile/screens/Trends";
import { PersonalSpendingPeriodControls } from "./SpendingPeriodControls";

const state = vi.hoisted(() => ({
  transactions: [] as Transaction[],
  recurring: [],
  trendPeriod: "month",
  trendMonthKey: "2026-10",
  trendView: "spending",
  viewMonthKey: "2026-12",
  set: vi.fn(),
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: typeof state) => unknown) => select(state),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/overview/DetailedSpendingAnalysis", () => ({
  DetailedSpendingAnalysis: () => null,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    locale: "en-CA",
    monthKey: (key: string) => key,
    money: (cents: number) => String(cents),
    txnSearchDate: (date: string) => date.slice(0, 10),
  }),
}));
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  state.set.mockClear();
});
function render(children: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(children));
}
it.each([DesktopTrends, MobileTrends])(
  "opens Personal category transactions in the report itself",
  (Trends) => {
    const base = {
      categoryName: "Groceries",
      amountCents: -25000,
      occurredAt: "2026-10-02T12:00:00Z",
    };
    state.transactions = [
      { ...base, id: "buy", merchant: "Maple Foods" },
      { ...base, id: "refund", merchant: "Store credit", amountCents: 5000, kind: "reimbursement" },
      { ...base, id: "outside", merchant: "September market", occurredAt: "2026-09-03T12:00:00Z" },
    ] as Transaction[];
    render(<Trends />);
    const toolbar = host.querySelector(".trends-toolbar")!;
    const modes = toolbar.querySelectorAll('[aria-label="reportMode"] button');
    expect([...modes].map((button) => button.textContent)).toEqual(["cashflow", "spending"]);
    expect(
      toolbar.querySelector('.trends-toolbar-dates [aria-label="reportPeriod"]'),
    ).not.toBeNull();
    const groceries = [
      ...host.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]'),
    ].find((button) => button.textContent?.includes("Groceries"))!;
    expect(groceries.textContent).toContain("$200");
    act(() => groceries.click());
    const dialog = host.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain("20000");
    expect(dialog.textContent).toContain("Store credit");
    expect(dialog.textContent).toContain("reimbursement");
    expect(dialog.textContent).not.toContain("September market");
    expect(dialog.querySelectorAll("li")).toHaveLength(2);
    expect(state.set).not.toHaveBeenCalled();
  },
);

it("changes the Personal Spending month without writing the ledger month or any date filter", () => {
  render(<PersonalSpendingPeriodControls />);
  act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')!.click());
  expect(state.set).toHaveBeenCalledWith({ trendPeriod: "month", trendMonthKey: "2026-09" });
});
