import { act, useCallback, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ money: String, txnSearchDate: (date: string) => date.slice(0, 10) }),
}));
vi.mock("@/hooks/useMobileBackLayer", () => ({ useMobileBackLayer: () => {} }));
import { useQuickSearchShortcut } from "@/hooks/useQuickSearchShortcut";
import { QuickSearch, type QuickSearchSource } from "./QuickSearch";

const source: QuickSearchSource = {
  pages: [
    { id: "overview", icon: "overview", label: "Overview" },
    { id: "budget", icon: "budget", label: "Budget" },
  ],
  categories: [{ id: "food", name: "Food", emoji: "🍎" }],
  findRecords: (query) =>
    query === "maple"
      ? Array.from({ length: 9 }, (_, index) => ({
          id: `r${index}`,
          name: "maple market",
          emoji: "🛒",
          category: "Food",
          date: "2026-06-05",
          amountCents: -500,
        }))
      : [],
  onPage: vi.fn(),
  onCategory: vi.fn(),
  onRecord: vi.fn(),
  onAllRecords: vi.fn(),
};
function Page({ enabled = true }: { enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  useQuickSearchShortcut(
    enabled,
    useCallback(() => setOpen(true), []),
  );
  return open ? <QuickSearch source={source} onClose={() => setOpen(false)} /> : null;
}
let host: HTMLElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root.render(<Page />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
const press = (init: KeyboardEventInit, target: EventTarget = window) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  act(() => void target.dispatchEvent(event));
  return event;
};
const field = () => host.querySelector<HTMLInputElement>('[role="combobox"]')!;
const type = (text: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(), text);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });
const options = () => [...host.querySelectorAll('[role="option"]')];

it("opens with the platform's own key, and never over another dialog", () => {
  press({ key: "k", ctrlKey: true });
  expect(field()).toBeNull();
  const dialog = host.appendChild(document.createElement("div"));
  dialog.setAttribute("role", "dialog");
  expect(press({ key: "k", metaKey: true }).defaultPrevented).toBe(true);
  expect(field()).toBeNull();
  dialog.remove();
  press({ key: "k", metaKey: true });
  expect(field()).not.toBeNull();
});
it("uses Ctrl+K away from Apple keyboards, and nothing while turned off", () => {
  vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32");
  act(() => root.render(<Page enabled={false} />));
  expect(press({ key: "k", ctrlKey: true }).defaultPrevented).toBe(false);
  act(() => root.render(<Page />));
  press({ key: "k", ctrlKey: true });
  expect(field()).not.toBeNull();
});
it("moves with the arrows, wraps around, and opens with Enter", () => {
  press({ key: "k", metaKey: true });
  expect(options().map((row) => row.textContent)).toEqual(["Overview", "Budget"]);
  press({ key: "ArrowUp" }, field());
  expect(field().getAttribute("aria-activedescendant")).toBe(options()[1].id);
  press({ key: "Enter", isComposing: true }, field());
  expect(source.onPage).not.toHaveBeenCalled();
  press({ key: "Enter" }, field());
  expect(source.onPage).toHaveBeenCalledWith("budget");
  expect(field()).toBeNull();
});
it("opens a record, a category, or every matching record", () => {
  const pick = (text: string, index: number) => {
    press({ key: "k", metaKey: true });
    type(text);
    act(() => (options().at(index) as HTMLElement).click());
  };
  pick("maple", 0);
  expect(source.onRecord).toHaveBeenCalledWith("r0");
  pick("maple", -1);
  expect(source.onAllRecords).toHaveBeenCalledWith("maple");
  pick("food", 0);
  expect(source.onCategory).toHaveBeenCalledWith("food");
});
it("says when nothing matches", () => {
  press({ key: "k", metaKey: true });
  type("zzz");
  expect(options()).toHaveLength(0);
  expect(host.textContent).toContain("none");
});
