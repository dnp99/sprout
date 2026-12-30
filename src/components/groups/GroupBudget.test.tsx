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
const onOpenCategory = vi.fn<(id: string, general?: boolean) => void>();
const onManageCategories = vi.fn();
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
          onManageCategories,
        }),
      ),
    ),
  );
const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent === text);
/** Families start closed, unless a row opened just before had one open. */
const openFamily = () =>
  act(() => host.querySelector<HTMLButtonElement>('section [aria-expanded="false"]')?.click());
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
  type("Budget amount for Food", "250");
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

it("shows the spending a parent's amount pays for beside it", () => {
  render(data());
  openEditor();
  const row = () => field("Budget amount for Food").closest("div")!.textContent;
  expect(row()).toContain("$0 spent");
  type("Budget amount for Food / Groceries", "");
  type("Budget amount for Food", "100");
  expect(row()).toContain("$25 spent");
});

it("clears rows the copied month left empty", async () => {
  groupFetch.mockResolvedValue({ budget: { poolCents: 50000, allocations: { food: 10000 } } });
  render(data());
  openEditor();
  await act(async () => button("Copy previous month")!.click());
  expect(field("Budget amount for Food").value).toBe("100");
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
  expect(host.textContent).toContain("$25 of $600");
  expect(host.textContent).toContain("$575 left");
  expect(host.textContent).toContain("2 categories");
  expect(host.textContent).not.toContain("Groceries");
  openFamily();
  act(() =>
    [...host.querySelectorAll("button")].find((b) => b.textContent!.includes("Groceries"))!.click(),
  );
  expect(onOpenCategory).toHaveBeenCalledWith("groceries", false);
});

it("opens only what was filed on the parent from its general row", () => {
  render({
    ...data(),
    summary: { categorySpending: { food: 1000, groceries: 2500 }, spendingCents: 3500 },
  } as unknown as GroupSnapshot);
  openFamily();
  const general = [...host.querySelectorAll("button")].find((b) =>
    b.textContent!.includes("Food (general)"),
  )!;
  expect(general.textContent).toContain("$10 spent");
  act(() => general.click());
  expect(onOpenCategory.mock.calls.map(([id]) => id)).toEqual(["food"]);
});

it("edits amounts in place on desktop, each save building on the last", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  const finish: (() => void)[] = [];
  run.mockImplementation(() => new Promise<void>((resolve) => finish.push(resolve)));
  const enter = (label: string, value: string) => {
    act(() => host.querySelector<HTMLButtonElement>(`[aria-label^="${label}"]`)!.click());
    const name = host.querySelector("input:not(:disabled)")!.getAttribute("aria-label")!;
    type(name, value);
    return act(async () => {
      field(name).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
  };
  render(data());
  openFamily();
  await enter("Change the budget for Groceries", "500");
  await enter("Change the budget for Food", "700");
  expect(run).toHaveBeenCalledTimes(1);
  // The first save's figures arrive before the second is sent.
  render({ ...data(), budget: { poolCents: 100000, allocations: { groceries: 50000 } } } as never);
  await act(async () => finish[0]());
  expect(run).toHaveBeenLastCalledWith({
    type: "budget",
    month: "2026-12",
    poolCents: 100000,
    allocations: { food: 10000, groceries: 50000 },
  });
  await act(async () => finish[1]());
  run.mockImplementation(async () => {});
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
  openFamily();
  expect(host.textContent).toContain("Groceries");
  expect(host.querySelector('[aria-label="Edit budget"]')).toBeNull();
});

it("offers one budget for an unplanned family and opens the parent's field", () => {
  render({
    ...data(),
    budget: { poolCents: 100000, allocations: {}, exists: true },
  } as GroupSnapshot);
  expect(host.textContent).not.toContain("over");
  expect(host.querySelector('[aria-label="Set a budget for Groceries"]')).toBeNull();
  act(() => host.querySelector<HTMLButtonElement>('[aria-label="Set a budget for Food"]')!.click());
  expect(field("Budget amount for Food").hasAttribute("data-initial-focus")).toBe(true);
});

it("covers a subcategory with its parent's budget", () => {
  render({
    ...data(),
    budget: { poolCents: 100000, allocations: { food: 2000 }, exists: true },
  } as GroupSnapshot);
  expect(host.textContent).toContain("$5 over");
  expect(host.textContent).not.toContain("No budget");
  expect(host.textContent).not.toContain("Food (general)");
  // The heading already says it, so there is no count beside it.
  expect(host.textContent).not.toContain("over budget");
  expect(host.querySelector('[aria-label^="Set a budget"]')).toBeNull();
});

it("counts over-budget rows in a closed section and folds unused ones", () => {
  render({
    ...data(),
    budget: { poolCents: 100000, allocations: { groceries: 1000 }, exists: true },
  } as GroupSnapshot);
  const header = host.querySelector<HTMLButtonElement>("section [aria-expanded]")!;
  expect(header.getAttribute("aria-expanded")).toBe("false");
  expect(header.textContent).toContain("1 over budget");
  act(() => header.click());
  expect(host.textContent).not.toContain("Food (general)");
  act(() => button("Show 1 unused category")!.click());
  expect(host.textContent).toContain("Food (general)");
});

it("points to Settings for changing categories, unless the group is archived", () => {
  render(data());
  act(() => button("Settings → Categories")!.click());
  expect(onManageCategories).toHaveBeenCalledOnce();
  render(data("2026-12-01"));
  expect(button("Settings → Categories")).toBeUndefined();
});

it("lists categories with and without subcategories in one card, opening parents in place", () => {
  const categories = [...data().categories, { ...category("wifi", "Wi-Fi", null) }];
  render({
    ...data(),
    categories,
    summary: { categorySpending: { groceries: 2500, wifi: 5600 }, spendingCents: 8100 },
  } as unknown as GroupSnapshot);
  expect(host.querySelectorAll(".budget-section-rows")).toHaveLength(1);
  const row = (name: string) =>
    [...host.querySelectorAll<HTMLButtonElement>(".budget-section-rows button")].find((b) =>
      b.textContent!.includes(name),
    )!;
  expect(row("Wi-Fi").hasAttribute("aria-expanded")).toBe(false);
  act(() => row("Food").click());
  expect(row("Food").getAttribute("aria-expanded")).toBe("true");
  expect(row("Groceries")).toBeDefined();
  expect(onOpenCategory).not.toHaveBeenCalled();
  act(() => row("Wi-Fi").click());
  expect(onOpenCategory).toHaveBeenCalledWith("wifi", false);
});

it("keeps a parent's unused subcategories inside it", () => {
  const categories = [
    category("car", "Car", null),
    category("fuel", "Fuel", "car"),
    category("car-tickets", "Tickets", "car"),
    category("travel", "Travel", null),
    category("travel-tickets", "Tickets", "travel"),
  ];
  render({
    ...data(),
    categories,
    budget: { poolCents: 100000, allocations: {}, exists: true },
    summary: { categorySpending: { fuel: 2500 }, spendingCents: 2500 },
  } as unknown as GroupSnapshot);
  // Travel and its Tickets are not in use at all, so they wait at the end of the card.
  expect(button("Show 2 unused categories")).toBeDefined();
  expect(button("Show 1 unused category")).toBeUndefined();
  openFamily();
  act(() => button("Show 1 unused category")!.click());
  expect(host.textContent).toContain("Tickets");
  expect(host.textContent).not.toContain("Travel");
});
