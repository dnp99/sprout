import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import messages from "@/messages/en-CA.json";
import { EditBudgetDialog } from "./EditBudgetDialog";

const category = (id: string, name: string, cents: number, parentId: string | null = null) => ({
  id,
  name,
  parentId,
  emoji: "🛒",
  color: "#c98a5a",
  monthlyBudgetCents: cents,
  spentCents: 0,
});
const mock = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select(mock.state),
}));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("@/hooks/useMobileBackLayer", () => ({ useMobileBackLayer: vi.fn() }));
vi.mock("@/components/shared/AddCategoryForm", () => ({ AddCategoryForm: () => null }));

let root: Root;
let host: HTMLElement;
const onClose = vi.fn();
const saveBudgetPlan = vi.fn(async () => {});
const removeCategory = vi.fn(async () => {});

const button = (text: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text || b.getAttribute("aria-label") === text,
  )!;
const click = (element: Element) => act(async () => (element as HTMLElement).click());
const field = (label: string) => host.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
function type(label: string, value: string) {
  const input = field(label);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  const categories = [
    category("food", "Food", 0),
    category("groceries", "Groceries", 60000, "food"),
    category("travel", "Travel", 0),
    category("flights", "Flights", 0, "travel"),
  ];
  mock.state = {
    locale: "en-CA",
    user: { budgetPoolCents: 100000 },
    categories,
    webBudgets: Object.fromEntries(categories.map((c) => [c.id, c.monthlyBudgetCents])),
    incomeSources: [
      { id: "pay", name: "Paycheque", emoji: "💼", expectedMonthlyCents: 150000, sortOrder: 0 },
    ],
    budgetChanges: [],
    viewMonthKey: "2026-12",
    transactions: [],
    saveBudgetPlan,
    removeCategory,
    removeIncomeSource: vi.fn(),
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      createElement(
        NextIntlClientProvider,
        { locale: "en-CA", messages, timeZone: "UTC" } as never,
        createElement(EditBudgetDialog, { onClose }),
      ),
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("opens funded groups, folds empty ones and keeps a group open once cleared", () => {
  const toggle = (name: string) =>
    [...host.querySelectorAll("[aria-expanded]")].find((b) => b.textContent?.includes(name))!;
  expect(toggle("Food").getAttribute("aria-expanded")).toBe("true");
  expect(toggle("Travel").getAttribute("aria-expanded")).toBe("false");
  type("Budget amount for Food / Groceries", "");
  expect(toggle("Food").getAttribute("aria-expanded")).toBe("true");
});

it("says what a parent's amount covers, following the draft", () => {
  expect(host.textContent).toContain("Covers subcategories without their own amount");
  expect(host.textContent).not.toContain("(general)");
  const flights = () => field("Budget amount for Travel / Flights").placeholder;
  expect(flights()).toBe("–");
  type("Budget amount for Travel", "300");
  expect(flights()).toBe("Covered");
  type("Budget amount for Travel", "");
  expect(flights()).toBe("–");
});

it("sends only changed amounts, once, on Save", async () => {
  type("Budget amount for Food / Groceries", "700");
  type("Budget amount for Paycheque", "1,600");
  expect(host.textContent).toContain("$300 left");
  expect(saveBudgetPlan).not.toHaveBeenCalled();
  await click(button("Save changes"));
  expect(saveBudgetPlan).toHaveBeenCalledExactlyOnceWith(
    {
      allocations: { groceries: 70000 },
      expectedIncome: { pay: 160000 },
      newIncomeSources: [],
    },
    "2026-12",
  );
  expect(onClose).toHaveBeenCalledOnce();
});

it("asks before discarding edits, and closes straight away without any", async () => {
  await click(button("Close"));
  expect(onClose).toHaveBeenCalledOnce();
  onClose.mockClear();
  type("Monthly spending limit", "2000");
  await click(button("Close"));
  expect(onClose).not.toHaveBeenCalled();
  await click(button("Keep editing"));
  expect(field("Monthly spending limit").value).toBe("2000");
  await click(button("Close"));
  await click(button("Discard"));
  expect(onClose).toHaveBeenCalledOnce();
  expect(saveBudgetPlan).not.toHaveBeenCalled();
});

it("blocks Save while over the limit or unreadable", () => {
  type("Budget amount for Food / Groceries", "1,200");
  expect(host.textContent).toContain("$200 over");
  expect(button("Save changes").disabled).toBe(true);
  type("Budget amount for Food / Groceries", "abc");
  expect(button("Save changes").disabled).toBe(true);
});

it("reveals delete only while managing, and confirms first", async () => {
  expect(button("Delete Food / Groceries")).toBeUndefined();
  await click(button("Manage: Expenses"));
  await click(button("Delete Food / Groceries"));
  expect(removeCategory).not.toHaveBeenCalled();
  await click(button("Delete"));
  expect(removeCategory).toHaveBeenCalledWith("groceries");
});

it("adds a named income source on Save", async () => {
  await click(button("Add source"));
  type("Budget amount for Income source name", "50");
  expect(button("Save changes").disabled).toBe(true);
  type("Income source name", "Tutoring");
  await click(button("Save changes"));
  expect(saveBudgetPlan).toHaveBeenCalledWith(
    expect.objectContaining({
      newIncomeSources: [{ name: "Tutoring", emoji: "💼", expectedMonthlyCents: 5000 }],
    }),
    "2026-12",
  );
});
