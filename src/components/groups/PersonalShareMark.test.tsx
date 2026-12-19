import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PersonalShareMark } from "./PersonalShareMark";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const tip = () => container.querySelector('[role="tooltip"]');
const fire = (target: Element, type: string, pointerType: string) =>
  act(() => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    target.dispatchEvent(event);
  });

it("explains itself on tap without opening the phone row", () => {
  const openRecord = vi.fn();
  act(() =>
    root.render(
      <button type="button" onClick={openRecord}>
        Maple Market <PersonalShareMark inRow />
      </button>,
    ),
  );
  const icon = container.querySelector('[aria-label="inPersonal"]')!;
  const tap = () => {
    fire(icon, "pointerdown", "touch");
    act(() => (icon as HTMLElement).click());
  };
  expect(container.querySelector("button button")).toBeNull();
  tap();
  expect(tip()?.textContent).toBe("inPersonal");
  tap();
  expect(tip()).toBeNull();
  expect(openRecord).not.toHaveBeenCalled();
});

it("shows on mouse hover and hides on leave, Escape and scroll", () => {
  act(() => root.render(<PersonalShareMark />));
  const icon = container.querySelector("button")!;
  const hover = () => fire(icon, "pointerover", "mouse");
  hover();
  expect(tip()).not.toBeNull();
  fire(icon, "pointerout", "mouse");
  expect(tip()).toBeNull();
  hover();
  act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(tip()).toBeNull();
  fire(icon, "pointerout", "mouse");
  hover();
  act(() => void document.body.dispatchEvent(new Event("scroll", { bubbles: true })));
  expect(tip()).toBeNull();
});
