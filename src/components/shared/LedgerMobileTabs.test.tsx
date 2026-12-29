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
    "records",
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
it("keeps every tab but drops the labels while scrolling down", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  container = document.createElement("div");
  container.dataset.ledgerContext = "personal";
  const scroller = document.createElement("div");
  scroller.dataset.mobileScroll = "";
  Object.defineProperties(scroller, {
    scrollHeight: { value: 2000 },
    clientHeight: { value: 600 },
  });
  const host = document.createElement("div");
  container.append(scroller, host);
  document.body.append(container);
  root = createRoot(host);
  const show = (active: string) =>
    act(() => root.render(<LedgerMobileTabs active={active} onSelect={vi.fn()} />));
  const scroll = (top: number) =>
    act(() => {
      scroller.scrollTop = top;
      scroller.dispatchEvent(new Event("scroll"));
    });
  const compact = () => host.querySelector("nav")!.dataset.compact;
  show("home");
  expect(compact()).toBe("false");
  scroll(300);
  expect(compact()).toBe("true");
  expect(host.querySelectorAll("button[aria-label]")).toHaveLength(4);
  scroll(200);
  expect(compact()).toBe("false");
  scroll(400);
  scroll(1400);
  expect(compact()).toBe("false");
  scroll(900);
  scroll(1000);
  expect(compact()).toBe("true");
  show("trends");
  expect(compact()).toBe("false");
});

it("fills only the selected glyph", () => {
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
  expect(filled("transactions")).toEqual(["transactions"]);
  expect(filled("trends")).toEqual(["trends"]);
  expect(filled("settings")).toEqual([]);
});
