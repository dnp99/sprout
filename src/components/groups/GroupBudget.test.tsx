import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import messages from "@/messages/en-CA.json";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { GroupBudget } from "./GroupBudget";

const groupFetch = vi.hoisted(() => vi.fn());
vi.mock("@/state/groups", () => ({ groupFetch }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ locale: "en-CA" }),
}));

const category = (id: string, name: string, parentId: string | null, archived = false) => ({
  id,
  name,
  parentId,
  archived,
  emoji: "🛒",
  color: "#c98a5a",
});
const data = (archivedAt: string | null = null) =>
  ({
    group: { id: "maple", archivedAt },
    categories: [
      category("food", "Food", null),
      category("groceries", "Groceries", "food"),
      category("old", "Old", null, true),
    ],
    budget: { poolCents: 100000, allocations: { groceries: 60000 } },
    summary: { categorySpending: { groceries: 2500 }, spendingCents: 2500 },
  }) as unknown as GroupSnapshot;

let root: Root;
let host: HTMLElement;
const run = vi.fn(async () => {});
const onOpenCategory = vi.fn();
const render = (snapshot: GroupSnapshot) =>
  act(() =>
    root.render(
      createElement(
        NextIntlClientProvider,
        { locale: "en-CA", messages, timeZone: "UTC" } as never,
        createElement(GroupBudget, {
          data: snapshot,
          month: "2026-12",
          run,
          busy: false,
          onOpenCategory,
        }),
      ),
    ),
  );
const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent === text);
const openEditor = () =>
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="Edit budget"]')!.click());
const dialog = () => document.querySelector('[role="dialog"]');
const field = (label: string) =>
  document.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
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
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("saves typed amounts for the month and accepts an explicit zero", async () => {
  render(data());
  openEditor();
  expect(dialog()!.textContent).toContain("$25 spent");
  expect(dialog()!.textContent).not.toContain("Old");
  type("Budget amount for Food / Groceries", "0");
  type("Budget amount for Food (general)", "250");
  await act(async () => button("Save changes")!.click());
  expect(run).toHaveBeenCalledWith({
    type: "budget",
    month: "2026-12",
    poolCents: 100000,
    allocations: { food: 25000, groceries: 0 },
  });
  expect(dialog()).toBeNull();
});

it("blocks saving more than the monthly budget", () => {
  render(data());
  openEditor();
  type("Budget amount for Food / Groceries", "1,500");
  expect(button("Save changes")!.disabled).toBe(true);
  expect(dialog()!.textContent).toContain("$500 over");
});

it("clears rows the copied month left empty", async () => {
  groupFetch.mockResolvedValue({ budget: { poolCents: 50000, allocations: { food: 10000 } } });
  render(data());
  openEditor();
  await act(async () => button("Copy previous month")!.click());
  expect(field("Budget amount for Food (general)").value).toBe("100");
  expect(field("Budget amount for Food / Groceries").value).toBe("");
});

it("asks before dropping unsaved amounts", () => {
  render(data());
  openEditor();
  type("Budget amount for Food / Groceries", "10");
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click());
  expect(document.body.textContent).toContain(messages.budget.discardTitle);
  act(() => button(messages.budget.keepEditing)!.click());
  expect(field("Budget amount for Food / Groceries").value).toBe("10");
});

it("tracks planned, spent and left, and opens a category", () => {
  render(data());
  expect(host.textContent).toContain("$600 budget · $25 spent");
  expect(host.textContent).toContain("$575 left");
  act(() =>
    [...host.querySelectorAll("button")].find((b) => b.textContent!.includes("Groceries"))!.click(),
  );
  expect(onOpenCategory).toHaveBeenCalledWith("groceries");
});

it("prompts for a budget but still lists spending", () => {
  render({ ...data(), budget: { poolCents: 0, allocations: {}, exists: false } });
  expect(host.textContent).toContain("$25 spent");
  expect(host.textContent).not.toContain("over");
  act(() => button("Set a budget")!.click());
  expect(dialog()).not.toBeNull();
});

it("keeps an archived group readable but not editable", () => {
  render(data("2026-12-01"));
  expect(host.textContent).toContain("Groceries");
  expect(host.querySelector('[aria-label="Edit budget"]')).toBeNull();
});

it("offers a budget for unplanned spending and opens its field", () => {
  render({
    ...data(),
    budget: { poolCents: 100000, allocations: { food: 5000 }, exists: true },
  } as GroupSnapshot);
  expect(host.textContent).toContain("$25 spent · No budget");
  expect(host.textContent).not.toContain("over");
  act(() =>
    host.querySelector<HTMLButtonElement>('[aria-label="Set a budget for Groceries"]')!.click(),
  );
  expect(field("Budget amount for Food / Groceries").hasAttribute("data-initial-focus")).toBe(true);
});

it("counts over-budget rows in a closed section and folds unused ones", () => {
  render({
    ...data(),
    budget: { poolCents: 100000, allocations: { groceries: 1000 }, exists: true },
  } as GroupSnapshot);
  const header = host.querySelector<HTMLButtonElement>("section [aria-expanded]")!;
  act(() => header.click());
  expect(header.textContent).toContain("1 over budget");
  act(() => header.click());
  expect(host.textContent).not.toContain("Food (general)");
  act(() => button("Show 1 unused category")!.click());
  expect(host.textContent).toContain("Food (general)");
});
