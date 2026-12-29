import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import messages from "@/messages/en-CA.json";
import { addBudgetRow, budgetRow, emptyGroup } from "@/lib/budget-view";
import { BudgetSections } from "./BudgetSections";

vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ locale: "en-CA" }),
}));

const row = (id: string, budget: number, spent: number, parentId?: string, coveredBy?: string) =>
  budgetRow(
    { id, name: id, emoji: "🛒", color: "#c98a5a", parentId },
    budget * 100,
    spent * 100,
    coveredBy,
  );
function flexible(...rows: ReturnType<typeof row>[]) {
  const group = emptyGroup("flexible", "Flexible");
  for (const item of rows) addBudgetRow(group, item);
  return [group];
}
const family = () =>
  flexible(
    row("Dining", 350, 0),
    row("Takeout", 200, 50, "Dining"),
    row("Cafes", 0, 20, "Dining", "Dining"),
  );

let root: Root;
let host: HTMLElement;
const save = vi.fn<(id: string, cents: number) => Promise<void>>();
const onOpen = vi.fn();
function render(groups: ReturnType<typeof flexible>, planning: object | null = {}) {
  const allocatedCents = groups[0].budgetCents;
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
        <BudgetSections
          groups={groups}
          onOpen={onOpen}
          planning={
            planning ? { limitCents: 100000, allocatedCents, save, ...planning } : undefined
          }
        />
      </NextIntlClientProvider>,
    ),
  );
}
const disclosure = (name: string) =>
  host.querySelector<HTMLButtonElement>(`[aria-label="Subcategories of ${name}"]`);
const openFamily = (name: string) => act(() => disclosure(name)!.click());
const amount = (name: string) =>
  host.querySelector<HTMLButtonElement>(
    `[aria-label^="Change the budget for ${name},"], [aria-label="Set a budget for ${name}"]`,
  );
const input = () => host.querySelector("input");
const start = (name: string) => act(() => amount(name)!.click());
function type(value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const press = (key: string) =>
  act(async () => {
    input()!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  save.mockResolvedValue();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lists planned, spent and left, and saves a typed amount with Enter", async () => {
  render(flexible(row("Groceries", 600, 25)));
  expect(host.textContent).toContain("Planned $600Spent $25Left $575");
  start("Groceries");
  expect(input()!.value).toBe("600");
  expect(document.activeElement).toBe(input());
  type("700");
  await press("Enter");
  expect(save.mock.calls).toEqual([["Groceries", 70000]]);
  expect(input()).toBeNull();
  expect(document.activeElement).toBe(amount("Groceries"));
  expect(onOpen).not.toHaveBeenCalled();
});

it("saves on leaving the field, and Escape or no change saves nothing", async () => {
  vi.useFakeTimers();
  render(flexible(row("Groceries", 600, 25)));
  start("Groceries");
  type("650");
  await act(async () => input()!.blur());
  expect(save).toHaveBeenCalledWith("Groceries", 65000);
  save.mockClear();
  start("Groceries");
  type("1");
  await press("Escape");
  expect(input()).toBeNull();
  start("Groceries");
  await act(async () => input()!.blur());
  act(() => void vi.advanceTimersByTime(1000));
  expect(input()).toBeNull();
  expect(save).not.toHaveBeenCalled();
});

it("edits a family's total, leaving its subcategories' own amounts alone", async () => {
  render(family());
  expect(amount("Dining")!.textContent).toBe("$550");
  start("Dining");
  type("100");
  await press("Enter");
  expect(host.querySelector('[role="alert"]')!.textContent).toContain("already use $200");
  type("600");
  await press("Enter");
  expect(save.mock.calls).toEqual([["Dining", 40000]]);
});

it("lets a covered subcategory take its own amount", async () => {
  render(family());
  openFamily("Dining");
  expect(amount("Cafes")!.textContent).toBe("Covered");
  start("Cafes");
  type("40");
  await press("Enter");
  expect(save).toHaveBeenCalledWith("Cafes", 4000);
});

it("refuses to raise an amount past the limit, but always lowers one", async () => {
  render(flexible(row("Groceries", 600, 25)), { limitCents: 50000 });
  start("Groceries");
  type("601");
  await press("Enter");
  expect(host.querySelector('[role="alert"]')!.textContent).toContain("$101 over the $500");
  expect(save).not.toHaveBeenCalled();
  type("550");
  await press("Enter");
  expect(save).toHaveBeenCalledWith("Groceries", 55000);
});

it("keeps the typed amount when saving fails", async () => {
  save.mockRejectedValueOnce(new Error("Offline"));
  render(flexible(row("Groceries", 600, 25)));
  start("Groceries");
  type("700");
  await press("Enter");
  expect(host.querySelector('[role="alert"]')!.textContent).toBe("Offline");
  expect(input()!.value).toBe("700");
  expect(input()!.disabled).toBe(false);
});

it("says how far a past month's change reaches while it is edited", () => {
  render(flexible(row("Groceries", 600, 25)), { fromMonth: "2020-01" });
  expect(host.textContent).not.toContain("Applies from");
  start("Groceries");
  expect(host.textContent).toContain("Applies from January 2020 on");
});

it("keeps rows in place after an amount is edited", () => {
  render(flexible(row("Over", 10, 50), row("Calm", 100, 10)));
  const names = () =>
    [...host.querySelectorAll("section button:not([aria-label]):not([aria-expanded])")].map((b) =>
      b.textContent!.replace("🛒", ""),
    );
  expect(names()).toEqual(["Over", "Calm"]);
  start("Over");
  render(flexible(row("Over", 100, 50), row("Calm", 5, 10)));
  expect(names()).toEqual(["Over", "Calm"]);
});

it("shows amounts without editing when read-only", () => {
  render(family(), null);
  openFamily("Dining");
  expect(host.textContent).toContain("Planned $550");
  expect(host.textContent).toContain("Planned Covered");
  expect(amount("Dining")).toBeNull();
});

it("starts with Fixed open, its families closed and Flexible closed", () => {
  const fixed = { ...family()[0], id: "fixed", label: "Fixed" };
  const [other] = flexible(row("Groceries", 600, 25));
  render([fixed, other]);
  const expanded = () =>
    [...host.querySelectorAll("[aria-expanded]")].map((b) => b.getAttribute("aria-expanded"));
  expect(expanded()).toEqual(["true", "false", "false"]);
  expect(host.textContent).toContain("Planned $550");
  expect(host.textContent).toContain("1 category");
  expect(host.textContent).not.toContain("Takeout");
  openFamily("Dining");
  expect(host.textContent).toContain("Takeout");
  expect(onOpen).not.toHaveBeenCalled();
});

it("says on a closed parent that a subcategory is over", () => {
  render(
    flexible(
      row("Dining", 350, 0),
      row("Takeout", 20, 50, "Dining"),
      row("Cafes", 0, 20, "Dining", "Dining"),
    ),
  );
  const heading = () => host.querySelector('[role="group"]')!.textContent;
  expect(heading()).toContain("1 over budget");
  openFamily("Dining");
  expect(heading()).not.toContain("1 over budget");
  expect(heading()).toContain("$30 over");
});

it("restores what was open only on the way back from a row's page", () => {
  const page = () =>
    act(() =>
      root.render(
        <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
          <BudgetSections
            key={Math.random()}
            compact
            ledger="personal"
            groups={family()}
            onOpen={onOpen}
          />
        </NextIntlClientProvider>,
      ),
    );
  page();
  openFamily("Dining");
  const takeout = [...host.querySelectorAll("button")].find((b) =>
    b.textContent!.includes("Takeout"),
  )!;
  act(() => takeout.click());
  page();
  expect(host.textContent).toContain("Takeout");
  page();
  expect(host.textContent).not.toContain("Takeout");
});
