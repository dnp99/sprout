import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DesktopAccountMenu } from "./DesktopAccountMenu";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("./AppearanceDialog", () => ({
  AppearanceDialog: ({ context, onClose }: { context: string; onClose: () => void }) => (
    <div role="dialog" data-context={context}>
      <button onClick={onClose}>close</button>
    </div>
  ),
}));
vi.mock("./WhatsNew", () => ({
  WhatsNewDialog: ({ onDone }: { onDone: () => void }) => (
    <div role="dialog" data-news>
      <button onClick={onDone}>close</button>
    </div>
  ),
}));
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
it("offers What’s new, Settings, Appearance and the existing logout route, including in a collapsed rail", () => {
  const trigger = render(true);
  act(() => trigger.click());
  const items = container.querySelectorAll<HTMLElement>('[role="menuitem"]');
  expect(items).toHaveLength(4);
  expect(document.activeElement).toBe(items[0]);
  expect(items[3].getAttribute("href")).toBe("/logout");
  expect(items[3].className).toBe(`${items[0].className} text-danger`);
  act(() => items[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
  expect(document.activeElement).toBe(items[3]);
  act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
it("opens the Settings page, or Appearance over the page the person is on", () => {
  const trigger = render();
  const choose = (index: number) => {
    act(() => trigger.click());
    act(() => container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[index].click());
    expect(container.querySelector('[role="menu"]')).toBeNull();
  };
  choose(1);
  expect(onOpen).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(trigger);
  choose(2);
  const dialog = container.querySelector<HTMLElement>('[role="dialog"]')!;
  expect(dialog.dataset.context).toBe("group");
  // Nobody left the page for it.
  expect(onOpen).toHaveBeenCalledOnce();
  act(() => dialog.querySelector("button")!.click());
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});
it("holds navigation while a group change is saving, but still signs out", () => {
  const trigger = render(false, true);
  act(() => trigger.click());
  const items = container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
  expect([...items].map((item) => !!item.disabled)).toEqual([true, true, true, false]);
  expect(document.activeElement).toBe(items[3]);
});
it("opens What’s new over the page the person is on", () => {
  const trigger = render();
  act(() => trigger.click());
  act(() => container.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click());
  expect(container.querySelector("[data-news]")).not.toBeNull();
  expect(onOpen).not.toHaveBeenCalled();
  act(() => container.querySelector<HTMLButtonElement>("[data-news] button")!.click());
  expect(container.querySelector("[data-news]")).toBeNull();
});
