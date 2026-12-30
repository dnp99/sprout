import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Preferences } from "@/lib/user/preferences";
import { TransactionIcon } from "./TransactionIcon";

const state = vi.hoisted(() => ({ user: {} as Preferences }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select(state),
}));
vi.mock("@/state/provider", () => ({
  useCategoryIcons: () => state.user.categoryIcons ?? "emoji",
}));
vi.mock("./MerchantMark", () => ({ MerchantMark: () => <i data-logo="" /> }));

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const show = (user: Preferences, desktop: boolean, emoji = "🛒") => {
  state.user = user;
  act(() =>
    root.render(
      <TransactionIcon
        key={Math.random()}
        merchant="Maple Market"
        emoji={emoji}
        desktop={desktop}
      />,
    ),
  );
  if (host.querySelector("[data-logo]")) return "store";
  return host.querySelector("svg") ? "line" : host.textContent;
};

it("opens rows with the chosen icon on both layouts", () => {
  expect(show({}, true)).toBe("store");
  expect(show({}, false)).toBe("🛒");
  expect(show({ transactionIcon: "category" }, true)).toBe("🛒");
  expect(show({ transactionIcon: "store" }, false)).toBe("store");
});

it("draws line icons, keeping an emoji that has none", () => {
  expect(show({ categoryIcons: "line" }, false)).toBe("line");
  expect(show({ categoryIcons: "line" }, false, "🦖")).toBe("🦖");
});
