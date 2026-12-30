import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AccountHeader } from "./AccountHeader";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ user: { name: "Alex", greetingName: "Alex" } }),
}));
vi.mock("@/components/settings/AppearanceDialog", () => ({
  AppearanceDialog: ({ context, onClose }: { context: string; onClose: () => void }) => (
    <div role="dialog" data-context={context}>
      <button onClick={onClose}>close</button>
    </div>
  ),
}));
vi.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: () => <button aria-label="inbox.title" />,
}));
vi.mock("@/components/settings/WhatsNew", () => ({
  WhatsNewDialog: ({ onDone }: { onDone: () => void }) => (
    <div role="dialog" data-news>
      <button onClick={onDone}>close</button>
    </div>
  ),
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
const onOpen = vi.fn();
const settings = { context: "group" as const, onOpen };
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
  onOpen.mockReset();
});
const openMenu = () =>
  act(() =>
    container
      .querySelector<HTMLButtonElement>('[aria-label="settingsNavigation.accountMenu"]')!
      .click(),
  );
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
          settings={settings}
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
    choose("settingsPage.appearance");
    // Over this page, instead of leaving it.
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  },
);
it("offers What’s new, Settings, Appearance and Sign out, holding all but the last while saving", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const render = (disabled: boolean) =>
    act(() => root.render(<AccountHeader settings={{ ...settings, disabled }} />));
  render(false);
  openMenu();
  expect(menuItems().map((item) => item.textContent)).toEqual([
    "whatsNew.menu",
    "nav.settings",
    "settingsPage.appearance",
    "logout",
  ]);
  expect(document.activeElement).toBe(menuItems()[0]);
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
  });
  expect(document.activeElement).toBe(menuItems()[1]);
  choose("nav.settings");
  expect(document.querySelector('[role="menu"]')).toBeNull();
  expect(onOpen).toHaveBeenCalledOnce();
  render(true);
  openMenu();
  choose("whatsNew.menu");
  choose("nav.settings");
  choose("settingsPage.appearance");
  expect(onOpen).toHaveBeenCalledOnce();
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});
