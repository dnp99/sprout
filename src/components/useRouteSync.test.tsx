import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { useStore as useZustandStore } from "zustand";
import { useRouteSync } from "./useRouteSync";

const routing = vi.hoisted(() => ({ pathname: "/transactions", push: vi.fn() }));
const navigation = { push: routing.push };
const store = createStore<{
  webView: string;
  mobileScreen: string;
  txnCategory: string;
  txnBusinessId: string;
  txnBusinessPeriod: string;
  set: (patch: object) => void;
}>((set) => ({
  webView: "transactions",
  mobileScreen: "history",
  txnCategory: "all",
  txnBusinessId: "all",
  txnBusinessPeriod: "all",
  set,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => routing.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => navigation,
}));
vi.mock("@/state/store", () => ({
  useStore: (selector: (state: ReturnType<typeof store.getState>) => unknown) =>
    useZustandStore(store, selector),
}));
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
function Harness({ enabled }: { enabled: boolean }) {
  useRouteSync(enabled);
  return null;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  routing.push.mockClear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  store.setState({ webView: "transactions", mobileScreen: "history", txnCategory: "all" });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function visit(path: string, enabled = true) {
  routing.pathname = path.split("?")[0];
  window.history.replaceState({}, "", path);
  act(() => root.render(<Harness enabled={enabled} />));
}
it("returning from Groups hydrates the incoming route without pushing stale Transactions", () => {
  visit("/transactions");
  visit("/groups", false);
  visit("/home");
  expect(store.getState().webView).toBe("overview");
  expect(routing.push).not.toHaveBeenCalled();
  act(() => store.setState({ webView: "transactions" }));
  expect(routing.push).toHaveBeenCalledExactlyOnceWith("/transactions", { scroll: false });
});
it("incoming personal paths take precedence over stale store state", () => {
  visit("/transactions");
  visit("/settings");
  expect(store.getState().webView).toBe("settings");
  expect(routing.push).not.toHaveBeenCalled();
});

it("hydrates business scope on refresh and restores it through browser history", () => {
  visit("/transactions?business=maple&scope=all");
  expect(store.getState().txnBusinessId).toBe("maple");
  expect(store.getState().txnBusinessPeriod).toBe("all");
  expect(routing.push).not.toHaveBeenCalled();
  act(() => {
    window.history.replaceState({}, "", "/transactions?business=studio");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(store.getState().txnBusinessId).toBe("studio");
  expect(store.getState().txnBusinessPeriod).toBe("month");
  expect(routing.push).not.toHaveBeenCalled();
});

it("keeps the address in step on every navigation, not every other one", () => {
  visit("/transactions");
  for (const view of ["trends", "goals", "settings"]) {
    act(() => store.setState({ webView: view }));
    expect(routing.push).toHaveBeenLastCalledWith(`/${view}`, { scroll: false });
    // The pushed address arrives while the store already shows that section.
    visit(`/${view}`);
  }
  expect(routing.push).toHaveBeenCalledTimes(3);
});

it("still follows the next click after a Back that stays on the same section", () => {
  visit("/settings");
  act(() => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  act(() => store.setState({ webView: "transactions" }));
  expect(routing.push).toHaveBeenCalledExactlyOnceWith("/transactions", { scroll: false });
});
