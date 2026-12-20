import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ScrollRecordAction } from "./ScrollRecordAction";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
function render(disabled = false) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const add = vi.fn();
  act(() => root.render(<ScrollRecordAction onClick={add} disabled={disabled} />));
  return add;
}
it("shows its floating action immediately and uses the existing add callback", () => {
  const add = render();
  const button = container.querySelector<HTMLButtonElement>(".calendar-add")!;
  expect(button).not.toBeNull();
  act(() => button.click());
  expect(add).toHaveBeenCalledOnce();
});
it("disables the floating entry point when the ledger cannot accept records", () => {
  const add = render(true);
  for (const button of container.querySelectorAll("button")) {
    expect(button.disabled).toBe(true);
    act(() => button.click());
  }
  expect(add).not.toHaveBeenCalled();
});
it("steps aside while scrolling down and returns on the way up, at the top and on focus", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  container.dataset.mobileScroll = "";
  Object.defineProperties(container, {
    scrollHeight: { value: 2000 },
    clientHeight: { value: 600 },
  });
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<ScrollRecordAction onClick={vi.fn()} />));
  const dock = container.querySelector<HTMLElement>(".record-action-dock")!;
  const scroll = (top: number) =>
    act(() => {
      container.scrollTop = top;
      container.dispatchEvent(new Event("scroll"));
    });
  const hidden = () => dock.dataset.scrollHidden === "true";
  expect(hidden()).toBe(false);
  scroll(300);
  expect(hidden()).toBe(true);
  scroll(297); // jitter
  expect(hidden()).toBe(true);
  scroll(200);
  expect(hidden()).toBe(false);
  scroll(400);
  act(() => dock.querySelector("button")!.focus());
  expect(hidden()).toBe(false);
  scroll(500);
  scroll(1400); // the last row has reserved space, so the action can come back
  expect(hidden()).toBe(false);
  scroll(900);
  scroll(1000);
  scroll(0);
  expect(hidden()).toBe(false);
});
