import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { GroupCashFlowReport } from "./GroupCashFlowReport";
import { GroupSpendingReport } from "./GroupSpendingReport";
import { GroupReportRows } from "./GroupReportCards";
import { GroupMobileTrends } from "./GroupMobileTrends";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { Transaction } from "@/lib/types";
import { downloadTextFile } from "@/lib/download";

vi.mock("@/lib/download", () => ({ downloadTextFile: vi.fn() }));
vi.mock("./GroupDetailedSpendingInsights", () => ({ GroupDetailedSpendingInsights: () => null }));

const personal = vi.hoisted(() => ({ cashFlowMonthKey: "2025-01", categories: [], set: vi.fn() }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: typeof personal) => unknown) => select(personal),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    locale: "en-CA",
    money: (v: number) => `${v} cents`,
    monthKey: (v: string) => v,
    shortMonthKey: (v: string) => v.slice(5),
    txnSearchDate: (v: string) => v.slice(0, 10),
  }),
}));
const rows = [
  {
    id: "a",
    merchant: "Maple Market",
    categoryName: "Food",
    categoryId: "food",
    amountCents: -1200,
    occurredAt: "2026-10-02T12:00:00Z",
    isIncome: false,
  },
  {
    id: "b",
    merchant: "Income",
    categoryName: "Income",
    amountCents: 4000,
    occurredAt: "2026-10-02T12:00:00Z",
    isIncome: true,
  },
] as Transaction[];
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function render(element: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(element));
}

it("keeps cash-flow KPIs on the focused month, supports six-month picks and isolates Personal", () => {
  const pick = vi.fn();
  render(
    <GroupCashFlowReport
      transactions={rows}
      recurring={[]}
      scope={{ categories: [], month: "2026-09", onMonthChange: pick }}
    />,
  );
  const stats = container.querySelector("[data-group-report-kpis]")!;
  expect(stats.textContent).toContain("income0 cents");
  expect(stats.textContent).toContain("expenses0 cents");
  const buttons = [...container.querySelectorAll<HTMLButtonElement>(".soft-chart button")];
  expect(buttons).toHaveLength(6);
  act(() => buttons.at(-1)!.click());
  expect(pick).toHaveBeenCalledWith("2026-10");
  expect(personal.set).not.toHaveBeenCalled();
  expect(container.textContent).toContain("sparseScope");
});
it("preserves monthly chart drill-down and all four spending KPIs", () => {
  const drill = vi.fn();
  render(
    <GroupSpendingReport transactions={rows} period="6m" month="2026-10" onDrillMonth={drill} />,
  );
  expect(container.querySelector("[data-group-report-kpis]")?.children).toHaveLength(4);
  expect(container.querySelector("[data-group-report-kpis]")?.textContent).toContain("1200 cents");
  act(() => container.querySelector<HTMLButtonElement>(".soft-chart button")!.click());
  expect(drill).toHaveBeenCalledWith("2026-05");
  act(() =>
    [...container.querySelectorAll<HTMLButtonElement>(".soft-chart button")].at(-1)!.click(),
  );
  expect(drill).toHaveBeenLastCalledWith("2026-10");
});

it("steps through Spending months and jumps directly from the month picker", () => {
  const pick = vi.fn();
  render(
    <GroupMobileTrends
      data={{ recurring: [] } as unknown as GroupSnapshot}
      source={{
        month: "2026-10",
        categories: [],
        payers: [],
        transactions: rows.map((row) => ({ ...row, payerId: null })),
        onMonthChange: pick,
        loading: false,
      }}
      controls={{
        view: "spending",
        period: "month",
        onViewChange: vi.fn(),
        onPeriodChange: vi.fn(),
      }}
    />,
  );
  const toolbar = container.querySelector(".trends-toolbar")!;
  const modes = toolbar.querySelectorAll('[aria-label="reportMode"] button');
  expect([...modes].map((button) => button.textContent)).toEqual(["cashflow", "spending"]);
  const month = toolbar.querySelector(
    '.trends-toolbar-dates [role="group"][aria-label="chooseMonth"]',
  )!;
  act(() => month.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!.click());
  expect(pick).toHaveBeenLastCalledWith("2026-09");
  act(() => month.querySelector<HTMLButtonElement>("[aria-expanded]")!.click());
  const october = container.querySelector('[role="dialog"] [aria-label="2026-10"]')!;
  expect(october.getAttribute("aria-pressed")).toBe("true");
  act(() =>
    container.querySelector<HTMLButtonElement>('[role="dialog"] [aria-label="2026-07"]')!.click(),
  );
  expect(pick).toHaveBeenLastCalledWith("2026-07");
});

it("shows the same category total and its signed transactions for the selected period", () => {
  const buy = { ...rows[0], amountCents: -15000 };
  const transactions: Transaction[] = [
    buy,
    { ...buy, id: "b", merchant: "Maple Produce", amountCents: -10000 },
    { ...buy, id: "c", merchant: "Market credit", amountCents: 5000, kind: "reimbursement" },
    { ...buy, id: "d", merchant: "Outside month", occurredAt: "2026-09-30T12:00:00Z" },
    { ...buy, id: "e", merchant: "Excluded", excludeFromBudget: true },
    { ...buy, id: "f", merchant: "Other category", categoryName: "Dining" },
    { ...buy, id: "g", merchant: "Paycheck", isIncome: true, amountCents: 25000 },
  ];
  render(
    <GroupSpendingReport
      transactions={transactions}
      period="month"
      month="2026-10"
      onDrillMonth={vi.fn()}
    />,
  );
  const category = [
    ...container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]'),
  ].find((button) => button.textContent?.startsWith("Food"))!;
  expect(category.textContent).toContain("20000 cents");
  act(() => category.click());
  const dialog = container.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute("aria-label")).toBe("Food");
  expect(dialog.textContent).toContain("20000 cents");
  expect(dialog.textContent).toContain("Market credit");
  expect(dialog.textContent).toContain("refund");
  expect(dialog.textContent).toContain("-15000 cents");
  expect(dialog.textContent).toContain("2026-10-02");
  expect(dialog.textContent).not.toMatch(/Outside month|Excluded|Other category|Paycheck/);
  expect(dialog.querySelectorAll("li")).toHaveLength(3);
  act(() => dialog.querySelector<HTMLButtonElement>('button[aria-label="close"]')!.click());
  const income = container.querySelector<HTMLButtonElement>("[data-group-report-kpis] button")!;
  act(() => income.click());
  expect(container.querySelector('[role="dialog"]')?.textContent).toContain("Paycheck");
  expect(container.querySelector('[role="dialog"]')?.querySelectorAll("li")).toHaveLength(1);
});
it("keeps all long-list rows accessible through progressive disclosure", () => {
  render(
    <GroupReportRows
      empty="Empty"
      rows={Array.from({ length: 8 }, (_, i) => ({
        id: `${i}`,
        label: `Category ${i}`,
        value: `${i} cents`,
      }))}
    />,
  );
  expect(container.querySelectorAll("li")).toHaveLength(5);
  act(() => container.querySelector<HTMLButtonElement>("button")!.click());
  expect(container.querySelectorAll("li")).toHaveLength(8);
});
it("renders an empty report with controls and finite zero totals", () => {
  render(
    <GroupCashFlowReport
      transactions={[]}
      recurring={[]}
      scope={{ categories: [], month: "2026-10", onMonthChange: vi.fn() }}
    />,
  );
  expect(container.querySelector("[data-group-report-kpis]")?.textContent).toContain("0 cents");
  expect(container.textContent).not.toMatch(/NaN|Infinity/);
  expect(container.querySelectorAll(".soft-chart button")).toHaveLength(6);
});
it("retains Bar/Line switching and exports the six-month series as CSV", () => {
  render(
    <GroupCashFlowReport
      transactions={rows}
      recurring={[]}
      scope={{ categories: [], month: "2026-10", onMonthChange: vi.fn() }}
    />,
  );
  const line = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (button) => button.textContent === "line",
  )!;
  act(() => line.click());
  expect(line.getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelectorAll(".soft-chart ellipse")).toHaveLength(12);
  const exportButton = [...container.querySelectorAll<HTMLButtonElement>("button")].find((button) =>
    button.textContent?.includes("exportCsv"),
  )!;
  act(() => exportButton.click());
  expect(downloadTextFile).toHaveBeenCalledWith(
    "sprout-cash-flow-2026-05-to-2026-10.csv",
    expect.stringContaining("October 2026,40.00,12.00,28.00"),
  );
  expect(vi.mocked(downloadTextFile).mock.calls[0][1].split("\n")).toHaveLength(7);
});

it("starts unselected and resets Spending selection when the report month changes", () => {
  const report = (month: string) => (
    <GroupSpendingReport transactions={rows} period="month" month={month} onDrillMonth={vi.fn()} />
  );
  render(report("2026-10"));
  const bar = container.querySelector<HTMLButtonElement>(".soft-chart button")!;
  act(() => bar.click());
  expect(bar.getAttribute("aria-pressed")).toBe("true");
  act(() => root.render(report("2026-11")));
  expect(container.querySelector('.soft-chart button[aria-pressed="true"]')).toBeNull();
  expect(container.querySelector('.soft-chart [role="status"]')).toBeNull();
});
