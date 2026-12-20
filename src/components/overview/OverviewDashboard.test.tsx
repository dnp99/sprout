import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GroupOverview } from "@/components/groups/GroupOverview";
import { PersonalOverview } from "./PersonalOverview";
import { SpendingPreview } from "./SpendingPreview";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { Transaction, Category } from "@/lib/types";
import type { CalendarCardLayout } from "@/components/shared/EverydayCalendar";
import { formatMoney } from "@/lib/format";

const capture = vi.hoisted(() => ({
  set: vi.fn(),
  goMobile: vi.fn(),
  month: "",
  summary: {} as Record<string, number>,
  rows: [] as Transaction[],
}));
vi.mock("next-intl", () => ({
  useTranslations: () => Object.assign((key: string) => key, { rich: (key: string) => key }),
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ locale: "en-CA", money: formatMoney, monthKey: (key: string) => key }),
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) =>
    select({
      summary: {
        budgetCents: 100000,
        spentCents: 10000,
        incomeCents: 50000,
        savedCents: 40000,
        safeToSpendCents: 90000,
        daysLeft: 10,
        ...capture.summary,
      },
      viewMonthKey: capture.month,
      transactions: capture.rows,
      transactionsLoading: false,
      categories: [],
      recurring: [],
      set: capture.set,
      goMobile: capture.goMobile,
    }),
}));
vi.mock("@/components/shared/useActivationItems", () => ({ useActivationItems: () => [] }));
vi.mock("@/components/shared/PersonalCalendar", () => ({
  PersonalCalendar: ({ month, renderCards }: { month?: string; renderCards: CalendarCardLayout }) =>
    renderCards({ calendar: <div data-personal-calendar={month ?? ""} />, recent: <div /> }),
}));
vi.mock("@/components/groups/GroupCalendar", () => ({
  GroupCalendar: ({
    data,
    renderCards,
  }: {
    data: GroupSnapshot;
    renderCards: CalendarCardLayout;
  }) => renderCards({ calendar: <div data-group-calendar={data.group.id} />, recent: <div /> }),
}));
const budgetCard = () => host.querySelector<HTMLElement>('section[aria-label="budget"]')!;
const ring = () => host.querySelector<HTMLButtonElement>(".budget-ring");
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  capture.month = "";
  capture.summary = {};
  capture.rows = [];
  capture.set.mockClear();
  capture.goMobile.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
const group = (id: string, spending: number, exists = true) =>
  ({
    group: { id, memberId: "alex", role: "owner" },
    members: [
      { id: "alex", name: "Alex", status: "active", role: "owner", userId: null },
      { id: "taylor", name: "Taylor", status: "active", role: "member", userId: null },
    ],
    categories: [
      {
        id: "food",
        name: "Food",
        parentId: null,
        emoji: "",
        color: "var(--primary)",
        archived: false,
      },
    ],
    splitDefaults: { method: "equal", valid: true, participants: [] },
    summary: {
      spendingCents: spending,
      incomeCents: 50000,
      yourShareCents: Math.round(spending / 2),
      youPaidCents: spending,
      categorySpending: { food: spending },
    },
    budget: { exists, poolCents: 100000, allocations: {} },
    entries: [],
    calendarEntries: [],
    // Unsplit expense paid by alex; the equal default estimates a 50/50 share.
    reportEntries: [
      {
        id: `${id}-row`,
        authorId: "alex",
        kind: "expense",
        categoryId: "food",
        payerId: "alex",
        merchant: `${id} Market`,
        note: "",
        occurredOn: "2026-11-10",
        amountCents: -spending,
        refundOf: null,
        settlement: true,
        splitMethod: "equal",
        version: 0,
        voidedAt: null,
        shares: [],
      },
    ],
  }) as unknown as GroupSnapshot;
it("keeps Group summary and widgets tied to the supplied group, including missing budgets", () => {
  const viewAll = vi.fn(),
    explore = vi.fn(),
    budget = vi.fn(),
    settle = vi.fn();
  const render = (data: GroupSnapshot) =>
    act(() =>
      root.render(
        <GroupOverview
          data={data}
          month="2026-11"
          onMonthChange={vi.fn()}
          loading={false}
          busy={false}
          onEdit={vi.fn()}
          onViewAll={viewAll}
          onExplore={explore}
          onBudget={budget}
          onSettle={settle}
        />,
      ),
    );
  render(group("maple", 12000));
  const shared = () => host.querySelector('[aria-label="sharedBudget"]')!;
  expect(shared().textContent).toContain("$120");
  expect(ring()?.textContent).toContain("$880");
  expect(shared().nextElementSibling?.className).toContain("dashboard-metrics");
  // The budget card covers spending and income, so only the member's cards remain.
  expect(host.querySelectorAll(".dashboard-metric")).toHaveLength(2);
  // The viewer's split-adjusted share (half of 12000 in the mock) and what they paid,
  // on cards named after the signed-in member.
  expect(host.querySelector('[aria-label="memberShare"]')?.textContent).toContain("$60");
  expect(host.querySelector('[aria-label="memberPaid"]')?.textContent).toContain("$120");
  expect(host.querySelector("[data-group-calendar]")?.getAttribute("data-group-calendar")).toBe(
    "maple",
  );
  expect(host.querySelector("[data-personal-calendar]")).toBeNull();
  render(group("cedar", 25000, false));
  expect(shared().textContent).toContain("$250");
  expect(shared().textContent).toContain("budgetNotSet");
  expect(ring()).toBeNull();
  expect(host.textContent).not.toContain("maple Market");
  act(() =>
    [...host.querySelectorAll("button")].find((b) => b.textContent === "exploreTrends")!.click(),
  );
  expect(explore).toHaveBeenCalledOnce();
  expect(capture.set).not.toHaveBeenCalled();
});
it.each([false, true])(
  "Personal navigation preserves the independently-owned Trends period (mobile=%s)",
  (mobile) => {
    act(() => root.render(<PersonalOverview mobile={mobile} />));
    expect(budgetCard().textContent).toContain("$100");
    act(() =>
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === (mobile ? "exploreTrends" : "seeTrends"))!
        .click(),
    );
    if (mobile) expect(capture.goMobile).toHaveBeenCalledWith("trends");
    else expect(capture.set).toHaveBeenCalledWith({ webView: "trends" });
  },
);
it("uses the established signed comparison engine for a full month, with only three category rows", () => {
  const transaction = (
    id: string,
    categoryId: string,
    amountCents: number,
    date: string,
    kind = "expense",
  ) =>
    ({
      id,
      categoryId,
      categoryName: categoryId,
      amountCents,
      isIncome: false,
      kind,
      occurredAt: `${date}T12:00:00Z`,
      merchant: id,
      excludeFromBudget: false,
    }) as Transaction;
  const categories = ["food", "rent", "travel", "books"].map((id) => ({
    id,
    name: id,
    color: "var(--primary)",
  })) as Category[];
  act(() =>
    root.render(
      <SpendingPreview
        month="2026-11"
        categories={categories}
        transactions={[
          transaction("food", "food", -10000, "2026-11-01"),
          transaction("refund", "food", 2000, "2026-11-02", "reimbursement"),
          transaction("rent", "rent", -5000, "2026-11-01"),
          transaction("future", "travel", -3000, "2026-11-29"),
          transaction("book", "books", -1000, "2026-11-03"),
        ]}
        loading={false}
        onExplore={vi.fn()}
        phone
      />,
    ),
  );
  expect(host.querySelector(".dashboard-budget-value")?.textContent).toBe("$170");
  expect(host.querySelectorAll(".dashboard-category-preview > li")).toHaveLength(3);
  expect(host.querySelector("[class*=comparison-chart]")).toBeNull();
});

it("Personal Overview uses the chosen month and says it uses the current budget", () => {
  capture.month = "2026-09";
  capture.rows = [
    {
      occurredAt: "2026-09-01T12:00:00Z",
      amountCents: -12000,
      isIncome: false,
      excludeFromBudget: false,
      merchant: "Maple Cafe",
      categoryId: null,
      categoryName: "",
    },
  ] as Transaction[];
  act(() => root.render(<PersonalOverview />));
  expect(budgetCard().textContent).toContain("$120");
  expect(ring()?.textContent).toContain("$880");
  expect(
    host.querySelector("[data-personal-calendar]")?.getAttribute("data-personal-calendar"),
  ).toBe("2026-09");
  act(() => ring()!.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("currentBudgetScope");
});

it.each([true, false])("Personal opens with the budget ring once (mobile=%s)", (mobile) => {
  act(() => root.render(<PersonalOverview mobile={mobile} />));
  expect(host.querySelector(".overview-dashboard")?.firstElementChild).toBe(budgetCard());
  expect(host.querySelectorAll(".budget-ring")).toHaveLength(1);
  expect(ring()!.textContent).toBe("$900left");
  // Figures only: no daily allowance, pace or payday sentences.
  expect(host.querySelector(".budget-summary-notes")?.textContent).toBe("incomeMore");
  expect(budgetCard().textContent).toContain("incomeMore");
});

it("keeps income out of sight for people who don't record it", () => {
  capture.summary = { incomeCents: 0 };
  act(() => root.render(<PersonalOverview mobile />));
  expect(budgetCard().textContent).not.toMatch(/income/i);
  act(() => ring()!.click());
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.textContent).toMatch(/\$1,000.*100.*\$900/);
  expect(dialog.textContent).not.toMatch(/income/i);
});

it("shows how far over budget, rounding against the reader", () => {
  capture.summary = { spentCents: 100050, safeToSpendCents: 0, incomeCents: 0 };
  act(() => root.render(<PersonalOverview mobile />));
  expect(ring()!.textContent).toBe("$1over");
  expect(ring()!.hasAttribute("data-over")).toBe(true);
  expect(host.querySelector(".budget-summary-notes")?.textContent).toBe("");
  act(() => ring()!.click());
  const total = [...document.querySelectorAll('[role="dialog"] dd')].find(
    (value) => value.textContent === "$0.50",
  )!;
  expect(total.className).toContain("text-danger");
  expect(total.className).not.toContain("text-ink");
});

it("offers setup instead of an empty ring without a Personal budget", () => {
  capture.summary = { budgetCents: 0, safeToSpendCents: 0 };
  act(() => root.render(<PersonalOverview mobile />));
  expect(ring()).toBeNull();
  expect(budgetCard().textContent).toContain("$100");
  act(() =>
    [...budgetCard().querySelectorAll("button")]
      .find((b) => b.textContent === "setBudget")!
      .click(),
  );
  expect(capture.goMobile).toHaveBeenCalledWith("budget");
});

/** Share of the ring that is filled, from the arc's dash length. */
const arcShare = () => {
  const arc = ring()!.querySelector(".budget-ring-arc");
  return arc ? Number(arc.getAttribute("stroke-dasharray")!.split(" ")[0]) / (2 * Math.PI * 46) : 0;
};
it("fills the ring with what is left, matching the figure inside it", () => {
  act(() => root.render(<PersonalOverview mobile />));
  expect(arcShare()).toBeCloseTo(0.9);
  capture.summary = { spentCents: 100000, safeToSpendCents: 0 };
  act(() => root.render(<PersonalOverview mobile key="spent" />));
  expect(arcShare()).toBe(0);
});

it("adds the spending chart and month-free title on desktop only", () => {
  act(() => root.render(<PersonalOverview />));
  expect(budgetCard().querySelector("[data-budget-chart]")).not.toBeNull();
  expect(budgetCard().textContent).not.toContain("2026-");
  act(() => root.render(<PersonalOverview mobile key="phone" />));
  expect(budgetCard().querySelector("[data-budget-chart]")).toBeNull();
});

it("keeps the member's own figures and Split & settle inside Group's desktop budget card", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const settle = vi.fn();
  act(() =>
    root.render(
      <GroupOverview
        data={group("maple", 12000)}
        month="2026-11"
        onMonthChange={vi.fn()}
        loading={false}
        busy={false}
        onEdit={vi.fn()}
        onViewAll={vi.fn()}
        onExplore={vi.fn()}
        onBudget={vi.fn()}
        onSettle={settle}
      />,
    ),
  );
  const card = host.querySelector('[aria-label="sharedBudget"]')!;
  expect(host.querySelector(".dashboard-metric")).toBeNull();
  expect(card.querySelector(".budget-member dl")?.textContent).toBe("yourShare$60youPaid$120");
  act(() =>
    [...card.querySelectorAll("button")].find((b) => b.textContent === "settlements")!.click(),
  );
  expect(settle).toHaveBeenCalledOnce();
  // One way to the budget, not two.
  expect(
    [...host.querySelectorAll("button")].filter((b) => b.textContent === "viewBudget"),
  ).toHaveLength(1);
});
