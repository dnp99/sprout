import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/useModalFocus", () => ({ useModalFocus: () => {} }));
import { TransactionCategoryPicker } from "./TransactionCategoryPicker";
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const change = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  change.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
type Extra = Partial<Parameters<typeof TransactionCategoryPicker>[0]>;
const render = (extra: Extra = {}) =>
  act(() =>
    root.render(
      <TransactionCategoryPicker
        categories={[
          { id: "housing", name: "Housing" },
          { id: "rent", name: "Rent", parentId: "housing" },
          { id: "food", name: "Food" },
        ]}
        value=""
        onChange={change}
        label="Category"
        placeholder="Choose"
        required
        disabled={false}
        invalid={false}
        className=""
        {...extra}
      />,
    ),
  );
const openMenu = () => {
  act(() => host.querySelector("button")!.click());
  return document.querySelector<HTMLElement>('[role="dialog"]')!;
};
const button = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
    (item) => item.textContent === text,
  )!;
const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const press = (target: Element, key: string, isComposing = false) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, isComposing, bubbles: true, cancelable: true }),
    );
  });
const searchBox = () => document.querySelector<HTMLInputElement>('input[type="search"]')!;

it("lists every category under its parent and picks either one directly", () => {
  render();
  const choices = [...openMenu().querySelectorAll("[data-category-choice]")];
  expect(choices.map((item) => item.textContent)).toEqual(["🏷️Housing", "🏷️Rent", "🏷️Food"]);
  act(() => button("🏷️Rent").click());
  expect(change).toHaveBeenLastCalledWith("rent", "Rent");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  openMenu();
  act(() => button("🏷️Housing").click());
  expect(change).toHaveBeenLastCalledWith("housing", "Housing");
});
it("picks the first match with Enter, and nothing before anything is typed", () => {
  render();
  openMenu();
  press(searchBox(), "Enter");
  expect(change).not.toHaveBeenCalled();
  type(searchBox(), "ren");
  press(searchBox(), "Enter", true);
  expect(change).not.toHaveBeenCalled();
  press(searchBox(), "Enter");
  expect(change).toHaveBeenCalledWith("rent", "Rent");
});
it("moves through the rows with the arrow keys", () => {
  render();
  openMenu();
  searchBox().focus();
  press(searchBox(), "ArrowDown");
  expect(document.activeElement?.textContent).toBe("🏷️Housing");
  press(document.activeElement!, "ArrowDown");
  expect(document.activeElement?.textContent).toBe("🏷️Rent");
  press(document.activeElement!, "ArrowUp");
  press(document.activeElement!, "ArrowUp");
  expect(document.activeElement).toBe(searchBox());
});
it("shows suggestions first with their path, and hides them while searching", () => {
  render({ suggest: () => ["rent", "deleted"] });
  openMenu();
  const group = () => document.querySelector('[role="dialog"] [role="group"]');
  expect(group()!.textContent).toBe("suggested🏷️Housing / Rent");
  type(searchBox(), "food");
  expect(group()).toBeNull();
});
it("offers to clear only an optional category that is set", () => {
  render({ required: false });
  openMenu();
  expect(button("Choose")).toBeUndefined();
  render({ required: false, value: "food" });
  act(() => button("Choose").click());
  expect(change).toHaveBeenCalledWith("", "");
});
it("creates a category from the search text and picks it", async () => {
  const onCreate = vi.fn().mockResolvedValue("new-id");
  render({ onCreate });
  openMenu();
  type(searchBox(), "Garden");
  act(() => button("newCategory").click());
  const name = document.querySelector<HTMLInputElement>('input[aria-label="newName"]')!;
  expect(name.value).toBe("Garden");
  await act(async () => button("add").click());
  expect(onCreate).toHaveBeenCalledWith("Garden");
  expect(change).toHaveBeenCalledWith("new-id", "Garden");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});
it("picks the existing category instead of adding its name twice", async () => {
  const onCreate = vi.fn();
  render({ onCreate });
  openMenu();
  type(searchBox(), "food");
  act(() => button("newCategory").click());
  await act(async () => button("add").click());
  expect(onCreate).not.toHaveBeenCalled();
  expect(change).toHaveBeenCalledWith("food", "Food");
});
it("keeps the menu open and says why when a category can't be added", async () => {
  render({ onCreate: vi.fn().mockRejectedValue(new Error("No room")) });
  openMenu();
  act(() => button("newCategory").click());
  type(document.querySelector<HTMLInputElement>('input[aria-label="newName"]')!, "Garden");
  await act(async () => button("add").click());
  expect(document.querySelector('[role="alert"]')!.textContent).toBe("No room");
  expect(change).not.toHaveBeenCalled();
});
it("leaves out New category where none can be made", () => {
  render();
  openMenu();
  expect(button("newCategory")).toBeUndefined();
});
it("closing the drawer leaves the existing value unchanged", () => {
  render();
  act(() => host.querySelector("button")!.click());
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="close"]')!.click());
  expect(change).not.toHaveBeenCalled();
});
it("searches subcategories and shows their path", () => {
  render();
  act(() => host.querySelector("button")!.click());
  const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "rent");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.textContent).toContain("Housing / Rent");
  expect(dialog.textContent).not.toContain("Food");
});
it("uses a bounded anchored popover without a drawer backdrop on desktop", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render();
  act(() => host.querySelector("button")!.click());
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
  expect(dialog.style.width).toBe("340px");
  expect(dialog.style.maxHeight).toBe("440px");
  expect(dialog.parentElement?.classList.contains("modal-backdrop")).toBe(false);
  expect(dialog.querySelector("input")?.hasAttribute("data-initial-focus")).toBe(true);
});
