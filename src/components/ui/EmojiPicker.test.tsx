import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EmojiPickerButton } from "./EmojiPickerButton";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/useMobileBackLayer", () => ({ useMobileBackLayer: () => {} }));

vi.mock("@/state/store", () => ({
  useStore: (select: (value: { locale: string }) => unknown) => select({ locale: "en-CA" }),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const onChange = vi.fn();
const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const emoji = () => [...dialog().querySelectorAll<HTMLButtonElement>("button.emoji-glyph")];
const input = () => dialog().querySelector("input")!;
const search = (value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onChange.mockClear();
  onSubmit.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <form onSubmit={onSubmit}>
        <EmojiPickerButton value="🍽" onChange={onChange} label="Icon" suggested={["🏠", "🍽️"]} />
      </form>,
    ),
  );
  act(() => host.querySelector("button")!.click());
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(emoji().length).toBeGreaterThan(1800);
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("offers suggestions first and marks the current emoji, however it was stored", () => {
  expect(emoji()[0].textContent).toBe("🏠");
  expect(emoji()[0].getAttribute("aria-label")).toBe("house");
  expect(emoji()[1].getAttribute("aria-pressed")).toBe("true");
});

it("searches everything and picks with a click, then closes", () => {
  search("rocket");
  expect(emoji()[0].textContent).toBe("🚀");
  act(() => emoji()[0].click());
  expect(onChange).toHaveBeenCalledWith("🚀");
  expect(dialog()).toBeNull();
});

it("finds budgeting words that an emoji's name lacks", () => {
  for (const [word, found] of [
    ["mortgage", "🏠"],
    ["petrol", "⛽"],
  ]) {
    search(word);
    expect(emoji().map((button) => button.textContent)).toContain(found);
  }
});

it("picks the first match on Enter without submitting the form", () => {
  search("pizza");
  act(() => {
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(onChange).toHaveBeenCalledWith("🍕");
  expect(onSubmit).not.toHaveBeenCalled();
});

it("says when nothing matches", () => {
  search("zzzz");
  expect(emoji()).toHaveLength(0);
  expect(dialog().querySelector('[role="status"]')?.textContent).toBe("empty");
});
