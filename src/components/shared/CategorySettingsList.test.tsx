import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CategorySettingsList } from "./CategorySettingsList";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { name: string }) =>
    values ? `${key} ${values.name}` : key,
}));

const color = "#c98a5a";
const categories = [
  { id: "a", name: "Car", emoji: "🚗", color },
  { id: "b", name: "Tickets", parentId: "a", emoji: "⚠️", color },
  { id: "c", name: "Fun", emoji: "🎬", color },
  { id: "d", name: "Tickets", parentId: "c", emoji: "🎟️", color },
  { id: "e", name: "Phone", emoji: "📱", color },
];
const onEdit = vi.fn();
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onEdit.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const render = (props: Partial<Parameters<typeof CategorySettingsList>[0]> = { onEdit }) =>
  act(() =>
    root.render(<CategorySettingsList title="Categories" categories={categories} {...props} />),
  );
const family = (name: string) => container.querySelector(`[role="group"][aria-label="${name}"]`)!;
const toggle = (name: string) => family(name).querySelector<HTMLElement>("[aria-expanded]");
const edit = (path: string) =>
  container.querySelector<HTMLElement>(`button[aria-label="editCategoryNamed ${path}"]`);
const search = (text: string) =>
  act(() => {
    const input = container.querySelector("input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

it("edits from the row and opens subcategories from the count, one family at a time", () => {
  render();
  expect(container.querySelectorAll('[role="group"]')).toHaveLength(3);
  expect(edit("Car / Tickets")).toBeNull();
  expect(toggle("Car")!.textContent).toBe("subcategoriesOf Car 1");
  expect(toggle("Phone")).toBeNull();

  act(() => toggle("Car")!.click());
  expect(onEdit).not.toHaveBeenCalled();
  expect(toggle("Car")!.getAttribute("aria-expanded")).toBe("true");
  expect(toggle("Fun")!.getAttribute("aria-expanded")).toBe("false");
  act(() => edit("Car / Tickets")!.click());
  act(() => edit("Phone")!.click());
  expect(onEdit.mock.calls).toEqual([["b"], ["e"]]);

  act(() => toggle("Car")!.click());
  expect(edit("Car / Tickets")).toBeNull();
});

it("searches child paths, keeps their parent, and shows matching children", () => {
  render();
  search("Car / Tickets");
  expect(container.querySelectorAll('[role="group"]')).toHaveLength(1);
  expect(edit("Car / Tickets")).not.toBeNull();
  // Results are already open, so there is nothing to toggle.
  expect(toggle("Car")).toBeNull();
  search("Missing");
  expect(container.querySelectorAll('[role="group"]')).toHaveLength(0);
  expect(container.textContent).toContain("noCategories");
  search("");
  expect(edit("Car / Tickets")).toBeNull();
});

it("can only be read and opened without the handlers", () => {
  render({});
  expect([...container.querySelectorAll("button")]).toEqual([toggle("Car"), toggle("Fun")]);
  act(() => toggle("Car")!.click());
  expect(family("Car").textContent).toContain("Tickets");
});

it("offers Organize and Add beside the title under their full names", () => {
  const onOrganize = vi.fn();
  const onAdd = vi.fn();
  render({ onEdit, onOrganize, onAdd });
  act(() => container.querySelector<HTMLElement>('button[aria-label="treeTitle"]')!.click());
  act(() => container.querySelector<HTMLElement>('button[aria-label="addCategory"]')!.click());
  expect(onOrganize).toHaveBeenCalledOnce();
  expect(onAdd).toHaveBeenCalledOnce();
});
