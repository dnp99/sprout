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
const render = (snapshot: GroupSnapshot) =>
  act(() =>
    root.render(
      createElement(
        NextIntlClientProvider,
        { locale: "en-CA", messages, timeZone: "UTC" } as never,
        createElement(GroupBudget, { data: snapshot, month: "2026-12", run, busy: false }),
      ),
    ),
  );
const button = (text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === text);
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
  expect(host.textContent).toContain("$25 spent");
  expect(host.textContent).not.toContain("Old");
  type("Budget amount for Food / Groceries", "0");
  type("Budget amount for Food (general)", "250");
  await act(async () => button("Save")!.click());
  expect(run).toHaveBeenCalledWith({
    type: "budget",
    month: "2026-12",
    poolCents: 100000,
    allocations: { food: 25000, groceries: 0 },
  });
});

it("blocks saving more than the monthly budget", () => {
  render(data());
  type("Budget amount for Food / Groceries", "1,500");
  expect(button("Save")!.disabled).toBe(true);
  expect(host.textContent).toContain("$500 over");
});

it("clears rows the copied month left empty", async () => {
  groupFetch.mockResolvedValue({ budget: { poolCents: 50000, allocations: { food: 10000 } } });
  render(data());
  await act(async () => button("Copy previous month")!.click());
  expect(field("Budget amount for Food (general)").value).toBe("100");
  expect(field("Budget amount for Food / Groceries").value).toBe("");
});

it("keeps an archived group readable but not editable", () => {
  render(data("2026-12-01"));
  expect(button("Save")).toBeUndefined();
  expect(field("Budget amount for Food / Groceries").disabled).toBe(true);
  const toggle = host.querySelector<HTMLButtonElement>("[aria-expanded]")!;
  act(() => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
});
