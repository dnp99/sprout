import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { TransactionSort } from "./TransactionSort";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
const sorts = [
  { value: "date:desc", label: "Newest" },
  { value: "amount:desc", label: "Highest amount" },
];
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function render(value: string, onChange = vi.fn()) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // jsdom has no scrolling, which the open list uses.
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<TransactionSort phone sorts={sorts} value={value} onChange={onChange} />));
  return container.querySelector("button")!;
}

it("sorts from the phone icon as soon as an order is chosen", () => {
  const onChange = vi.fn();
  const button = render("date:desc", onChange);
  expect(button.getAttribute("aria-label")).toBe("sortLabel: Newest");
  expect(button.className).toContain("bg-card");
  act(() => button.click());
  const options = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')];
  expect(options.map((option) => option.textContent)).toEqual(["Newest", "Highest amount"]);
  act(() => options[1].click());
  expect(onChange).toHaveBeenCalledExactlyOnceWith("amount:desc");
});

it("tints and names the icon while another order is on", () => {
  const button = render("amount:desc");
  expect(button.getAttribute("aria-label")).toBe("sortLabel: Highest amount");
  expect(button.className).toContain("bg-primary-soft");
});
