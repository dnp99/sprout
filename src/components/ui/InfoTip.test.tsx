import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InfoTip } from "./InfoTip";

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("innerHeight", 800);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Opens a tooltip of the given height from an icon at the given position. */
function openAt(iconTop: number, tipHeight: number) {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(tipHeight);
  act(() => root.render(<InfoTip label="Explains the lock" icon={<span>i</span>} />));
  const icon = container.querySelector("button")!;
  vi.spyOn(icon, "getBoundingClientRect").mockReturnValue(new DOMRect(300, iconTop, 16, 16));
  act(() => icon.click());
  return container.querySelector<HTMLElement>('[role="tooltip"]')!;
}

it("opens above the icon when it fits", () => {
  const tip = openAt(400, 100);
  expect(tip.style.top).toBe(`${400 - 8 - 100}px`);
  expect(tip.style.visibility).toBe("visible");
});

it("opens below when a long explanation doesn't fit above", () => {
  // The icon sits 180px from the top; a 170px tooltip would be cut off above.
  const tip = openAt(180, 170);
  expect(tip.style.top).toBe(`${180 + 16 + 8}px`);
});

it("stays inside the viewport when neither side fits", () => {
  const tip = openAt(100, 900);
  expect(parseFloat(tip.style.top)).toBeGreaterThanOrEqual(8);
});
