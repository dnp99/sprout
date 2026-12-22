import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LedgerDemo } from "./LedgerDemo";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<LedgerDemo />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const type = (value: string) =>
  act(() => {
    const input = container.querySelector("input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const submit = () =>
  act(() => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

it("turns typed text into a record and announces what's left", () => {
  type("pizza 20");
  submit();
  expect(container.textContent).toContain("Pizza");
  expect(container.textContent).toContain("Dining out, today");
  expect(container.querySelector("[aria-live]")?.textContent).toMatch(
    /^Added Pizza, \$20\. .* left\.$/,
  );
  expect(container.querySelector("input")!.value).toBe("");
});

it("explains what's missing and keeps the text", () => {
  type("pizza");
  submit();
  expect(container.querySelector('[role="status"]')?.textContent).toContain("Add one amount");
  expect(container.querySelector("input")!.value).toBe("pizza");
  expect(container.textContent).not.toContain("Dining out");
});
