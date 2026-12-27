import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DesktopAccountMenu } from "./DesktopAccountMenu";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
const onOpen = vi.fn();
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  onOpen.mockReset();
});
function render(compact = false, disabled = false) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <DesktopAccountMenu compact={compact} settings={{ context: "group", disabled, onOpen }} />,
    ),
  );
  return container.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
}
it("offers Settings, Appearance and the existing logout route, including in a collapsed rail", () => {
  const trigger = render(true);
  act(() => trigger.click());
  const items = container.querySelectorAll<HTMLElement>('[role="menuitem"]');
  expect(items).toHaveLength(3);
  expect(document.activeElement).toBe(items[0]);
  expect(items[2].getAttribute("href")).toBe("/logout");
  expect(items[2].className).toBe(`${items[0].className} text-danger`);
  act(() => items[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
  expect(document.activeElement).toBe(items[2]);
  act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
it("opens the Settings page or its Appearance section and returns focus", () => {
  const trigger = render();
  for (const [index, section] of [null, "appearance"].entries()) {
    act(() => trigger.click());
    act(() => container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[index].click());
    expect(onOpen).toHaveBeenLastCalledWith(section);
    expect(container.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  }
});
it("holds navigation while a group change is saving, but still signs out", () => {
  const trigger = render(false, true);
  act(() => trigger.click());
  const items = container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
  expect([...items].map((item) => !!item.disabled)).toEqual([true, true, false]);
  expect(document.activeElement).toBe(items[2]);
});
