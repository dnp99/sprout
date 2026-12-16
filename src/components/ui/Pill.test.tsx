import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Pill } from "./Pill";

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
function render(node: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(node));
  return container.querySelector<HTMLButtonElement>("button")!;
}
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("is a plain button that is not a toggle unless `selected` is given", () => {
  const pill = render(<Pill>Saved</Pill>);
  expect(pill.type).toBe("button");
  expect(pill.hasAttribute("aria-pressed")).toBe(false);
  expect(pill.hasAttribute("data-pill")).toBe(true);
});

it("exposes selection with aria-pressed and the primary classes palettes key on", () => {
  const on = render(<Pill selected>Expenses</Pill>);
  expect(on.getAttribute("aria-pressed")).toBe("true");
  expect(on.className).toContain("bg-primary");
  expect(on.className).toContain("text-onprimary");
  act(() => root.unmount());
  container.remove();
  const off = render(<Pill selected={false}>Expenses</Pill>);
  expect(off.getAttribute("aria-pressed")).toBe("false");
  expect(off.className).not.toContain("text-onprimary");
});

it("a removable pill shows the ✕ and fires onClick", () => {
  const onClick = vi.fn();
  const pill = render(
    <Pill removable aria-label="Remove Dining filter" onClick={onClick}>
      Dining
    </Pill>,
  );
  expect(pill.hasAttribute("data-pill-removable")).toBe(true);
  expect(pill.querySelector(".pill-remove")).not.toBeNull();
  act(() => pill.click());
  expect(onClick).toHaveBeenCalledOnce();
});

it("passes data attributes and layout classes through", () => {
  const pill = render(
    <Pill data-filter-kind="income" className="cozy-type-chip" disabled>
      Income
    </Pill>,
  );
  expect(pill.dataset.filterKind).toBe("income");
  expect(pill.classList.contains("cozy-type-chip")).toBe(true);
  expect(pill.classList.contains("pill")).toBe(true);
  expect(pill.disabled).toBe(true);
});
