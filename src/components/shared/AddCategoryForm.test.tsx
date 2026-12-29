import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Category } from "@/lib/types";
import { AddCategoryForm } from "./AddCategoryForm";

const category = (id: string, name: string, color: string, parentId?: string) =>
  ({
    id,
    name,
    color,
    parentId,
    emoji: "🛍️",
    monthlyBudgetCents: 0,
    budgetGroup: null,
  }) as Category;
const shopping = category("shopping", "Shopping", "#123456");
const state = vi.hoisted(() => ({
  locale: "en-CA",
  user: { budgetPoolCents: 0 },
  webBudgets: { shopping: 0 },
  incomeSources: [],
  budgetChanges: [] as unknown[],
  transactions: [],
  categories: [] as unknown[],
  saveCategory: vi.fn(async () => "new"),
  removeCategory: vi.fn(),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/useFormatters", () => ({ useFormatters: () => ({ monthKey: String }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (value: typeof state) => unknown) => select(state),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const onDone = vi.fn();
const render = (editing?: Category) =>
  act(() => root.render(<AddCategoryForm category={editing} onDone={onDone} />));
const field = <T extends HTMLElement>(label: string) =>
  host.querySelector<T>(`[aria-label="${label}"]`);
const parent = () =>
  [...host.querySelectorAll("select")].find((select) =>
    [...select.options].some((option) => option.textContent === "topLevelCategory"),
  );
const save = (label: string) =>
  act(async () =>
    [...host.querySelectorAll("button")].find((button) => button.textContent === label)!.click(),
  );

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.saveCategory.mockClear();
  state.categories = [shopping, category("gifts", "Gifts", "#123456", "shopping")];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("creates a subcategory in its parent's colour", async () => {
  render();
  expect(field("color")).toBeNull();
  expect([...parent()!.options].map((option) => option.value)).toEqual(["", "shopping"]);
  act(() => {
    const name = field<HTMLInputElement>("name")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Books");
    name.dispatchEvent(new Event("input", { bubbles: true }));
    parent()!.value = "shopping";
    parent()!.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await save("createCategory");
  expect(state.saveCategory).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Books", parentId: "shopping", color: "#123456" }),
    undefined,
  );
  expect(onDone).toHaveBeenCalled();
});

it("keeps colour and leaves the parent alone when editing", async () => {
  render(shopping);
  expect(field("color")).toBeNull();
  expect(parent()).toBeUndefined();
  await save("saveChanges");
  expect(state.saveCategory).toHaveBeenCalledWith(
    expect.not.objectContaining({ parentId: expect.anything() }),
    "shopping",
  );
});

it("shows a past month's own budget, says how far a change reaches, and saves it there", async () => {
  state.budgetChanges = [
    { subject: "shopping", month: "0000-00", amountCents: 20000 },
    { subject: "shopping", month: "2026-02", amountCents: 0 },
  ];
  act(() => root.render(<AddCategoryForm category={shopping} month="2026-01" onDone={onDone} />));
  state.budgetChanges = [];
  expect(host.querySelector<HTMLInputElement>('[inputmode="decimal"]')!.value).toBe("200");
  expect(host.textContent).toContain("pastMonthHint");
  await save("saveChanges");
  expect(state.saveCategory).toHaveBeenCalledWith(
    expect.objectContaining({ month: "2026-01", monthlyBudgetCents: 20000 }),
    "shopping",
  );
});
