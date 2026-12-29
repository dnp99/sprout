import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IconNames } from "./IconNames";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const press = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  press.mockClear();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() =>
    root.render(
      <>
        <IconNames />
        <button aria-label="Filters" onClick={press}>
          <svg />
        </button>
        <button aria-label="Select records" onClick={press}>
          Select
        </button>
      </>,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const button = (label: string) => host.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const send = (type: string, on: HTMLElement, pointerType = "touch", clientX = 0) =>
  act(() => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    on.dispatchEvent(event);
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const shown = () => document.querySelector("[data-icon-name]")?.textContent;

it("names an icon on press and hold, without pressing it", () => {
  const icon = button("Filters");
  send("pointerdown", icon);
  wait(500);
  expect(shown()).toBe("Filters");
  send("pointerup", icon);
  send("click", icon);
  expect(press).not.toHaveBeenCalled();
  wait(1500);
  expect(shown()).toBeUndefined();
  // The next ordinary tap works.
  send("pointerdown", icon);
  send("pointerup", icon);
  send("click", icon);
  wait(500);
  expect(press).toHaveBeenCalledOnce();
  expect(shown()).toBeUndefined();
});

it("ignores a mouse, a scroll and buttons that already show words", () => {
  send("pointerdown", button("Filters"), "mouse");
  wait(500);
  expect(shown()).toBeUndefined();
  send("pointerdown", button("Filters"));
  send("pointermove", button("Filters"), "touch", 30);
  wait(500);
  expect(shown()).toBeUndefined();
  send("pointerdown", button("Select records"));
  wait(500);
  expect(shown()).toBeUndefined();
});
