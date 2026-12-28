import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AccountsReturn } from "./AccountsReturn";
import { openAccounts } from "./open-accounts";

const nav = vi.hoisted(() => ({ pathname: "/accounts" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
const container = document.createElement("div");
let root: ReturnType<typeof createRoot>;
afterEach(() => {
  act(() => root.unmount());
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});
const render = () => act(() => root.render(<AccountsReturn />));
const start = () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(container);
};
const push = (href: string) => window.history.pushState(null, "", href);

it("goes back to the page whose link opened Accounts", async () => {
  start();
  push("/settings#settings-banks");
  openAccounts(push);
  render();
  const left = new Promise((done) => window.addEventListener("popstate", done, { once: true }));
  act(() => container.querySelector("button")!.click());
  await left;
  expect(window.location.pathname + window.location.hash).toBe("/settings#settings-banks");
});
it("has no Back from the sidebar, even when the page being left had one", () => {
  start();
  // The page changes first and the address follows.
  window.history.replaceState({ __sproutReturns: true }, "", "/settings#settings-appearance");
  nav.pathname = "/settings";
  render();
  expect(container.querySelector("button")).toBeNull();
  push("/accounts");
  nav.pathname = "/accounts";
  render();
  expect(container.querySelector("button")).toBeNull();
});
