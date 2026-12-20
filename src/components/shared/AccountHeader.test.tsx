import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AccountHeader } from "./AccountHeader";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ user: { name: "Alex", greetingName: "Alex" } }),
}));
vi.mock("@/components/settings/AccountSettings", () => ({
  AccountSettings: ({ section }: { section: string }) => <div>account-{section}</div>,
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
const openMenu = () =>
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="accountMenu"]')!.click());
const menuItems = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const choose = (label: string) =>
  act(() =>
    menuItems()
      .find((item) => item.textContent === label)!
      .click(),
  );
it.each([undefined, "nav.trends"])(
  "uses a compact page identity (%s) and keeps account access",
  (identityTitle) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <AccountHeader
          identityTitle={identityTitle}
          transactionContext={<button type="button">Maple House with a long shared name</button>}
        />,
      ),
    );
    expect(container.querySelector("h1")?.textContent).toBe(identityTitle ?? "nav.transactions");
    expect(container.querySelector(".account-greeting")).toBeNull();
    expect(container.querySelector(".transaction-page-identity button")?.textContent).toBe(
      "Maple House with a long shared name",
    );
    openMenu();
    choose("appearance");
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("account-appearance");
  },
);
it("opens account settings locally from the avatar without replacing the ledger", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <section data-ledger-context="group">
        <AccountHeader />
        <p>group-workspace</p>
      </section>,
    ),
  );
  openMenu();
  // Without an open space (the group directory) only account entries remain.
  expect(menuItems().map((item) => item.textContent)).toEqual([
    "accountProfile",
    "security",
    "appearance",
    "notifications",
    "logout",
  ]);
  choose("security");
  expect(document.querySelector('[role="menu"]')).toBeNull();
  expect(container.querySelector('[role="dialog"]')?.textContent).toContain("account-security");
  expect(container.textContent).toContain("group-workspace");
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="close"]')!.click());
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});
it("offers the open space's settings first and runs them without an account dialog", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onOpen = vi.fn();
  const onMembers = vi.fn();
  const render = (disabled = false) =>
    act(() =>
      root.render(
        <AccountHeader
          space={{ kind: "group", name: "Maple House", disabled, onOpen, onMembers }}
        />,
      ),
    );
  render();
  openMenu();
  expect(document.querySelector('[role="menu"]')?.textContent).toMatch(
    /^Maple HousegroupSettingsmembersyourAccount/,
  );
  expect(document.activeElement?.textContent).toBe("groupSettings");
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
  });
  expect(document.activeElement?.textContent).toBe("members");
  choose("members");
  expect(onMembers).toHaveBeenCalledOnce();
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  openMenu();
  choose("groupSettings");
  expect(onOpen).toHaveBeenCalledOnce();
  render(true);
  openMenu();
  choose("groupSettings");
  expect(onOpen).toHaveBeenCalledOnce();
});
