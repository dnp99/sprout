import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { LedgerMobileTabs } from "./LedgerMobileTabs";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
it("orders the everyday pages, keeps Goals inside Budget, and leaves Settings out", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const select = vi.fn();
  act(() => root.render(<LedgerMobileTabs active="goals" onSelect={select} />));
  const buttons = [...container.querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual([
    "home",
    "transactions",
    "trends",
    "budget",
  ]);
  expect(buttons[3].getAttribute("aria-label")).toBe("budgetGoals");
  expect(buttons[3].getAttribute("aria-current")).toBe("page");
  act(() => buttons[3].click());
  expect(select.mock.calls[0][0]).toMatchObject({ id: "budget", screen: "categories" });
  act(() => root.render(<LedgerMobileTabs active="settings" onSelect={select} />));
  expect(container.querySelector("[aria-current]")).toBeNull();
});
