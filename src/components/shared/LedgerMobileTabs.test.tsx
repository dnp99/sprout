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
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
    "home",
    "transactions",
    "trends",
    "budgetGoals",
  ]);
  expect(buttons[3].getAttribute("aria-current")).toBe("page");
  act(() => buttons[3].click());
  expect(select.mock.calls[0][0]).toMatchObject({ id: "budget", screen: "categories" });
  act(() => root.render(<LedgerMobileTabs active="settings" onSelect={select} />));
  expect(container.querySelector("[aria-current]")).toBeNull();
});
it("shows icons without visible labels, each with a name", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<LedgerMobileTabs active="overview" onSelect={vi.fn()} />));
  expect(container.textContent).toBe("");
  const buttons = [...container.querySelectorAll("button")];
  expect(buttons).toHaveLength(4);
  for (const button of buttons) {
    expect(button.querySelector("svg")).not.toBeNull();
    expect(button.getAttribute("aria-label")).toBeTruthy();
  }
});

it("fills only the selected Home or Budget glyph", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const filled = (active: string) => {
    act(() => root.render(<LedgerMobileTabs active={active} onSelect={vi.fn()} />));
    return [...container.querySelectorAll("button")]
      .filter((button) => button.querySelector('svg [fill="currentColor"]'))
      .map((button) => button.dataset.destination);
  };
  expect(filled("overview")).toEqual(["overview"]);
  expect(filled("budget")).toEqual(["budget"]);
  expect(filled("goals")).toEqual(["budget"]);
  expect(filled("trends")).toEqual([]);
});
