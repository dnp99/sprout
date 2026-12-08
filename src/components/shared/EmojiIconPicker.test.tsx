import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EmojiIconPicker } from "./EmojiIconPicker";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const onChange = vi.fn();
const buttons = () => [...host.querySelectorAll("button")];
const search = (value: string) => {
  const input = host.querySelector("input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onChange.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<EmojiIconPicker value="🍕" onChange={onChange} />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("finds semantic matches and preserves a selected legacy alias", () => {
  search("restaurant");
  expect(buttons()).toHaveLength(1);
  expect(buttons()[0].getAttribute("aria-label")).toBe("Dining");
  expect(buttons()[0].getAttribute("aria-pressed")).toBe("true");
  act(() => buttons()[0].click());
  expect(onChange).toHaveBeenCalledWith("🍕");
});

it("finds new choices, accepts accented queries, and shows an empty state", () => {
  search("Électricité");
  expect(buttons().some((button) => button.title === "Electricity")).toBe(true);
  search("plomberie");
  expect(buttons()).toHaveLength(1);
  expect(buttons()[0].title).toBe("Water");
  act(() => buttons()[0].click());
  expect(onChange).toHaveBeenCalledWith("💧");
  search("no matching symbol here");
  expect(buttons()).toHaveLength(0);
  expect(host.querySelector('[role="status"]')?.textContent).toBe("empty");
});
