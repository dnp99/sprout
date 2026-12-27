import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { accounts, banks, set } = vi.hoisted(() => ({
  accounts: [] as boolean[],
  banks: { on: true, asked: [] as boolean[] },
  set: vi.fn(),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => true }));
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick({ set }) }));
vi.mock("@/hooks/useBankSync", () => ({
  hasBankAccess: (status: unknown) => !!status,
  useBankSync: (shown: boolean) => {
    banks.asked.push(shown);
    return { status: banks.on ? {} : null };
  },
}));
vi.mock("./PersonalCategorySettings", () => ({ PersonalCategorySettings: () => null }));
vi.mock("./ConnectedApps", () => ({ ConnectedApps: () => null }));
vi.mock("./RulesPanel", () => ({ RulesPanel: () => null }));
vi.mock("./BusinessesPanel", () => ({ BusinessesPanel: () => null }));
vi.mock("./GettingStartedPanel", () => ({ GettingStartedPanel: () => null }));
vi.mock("./PwaInstallCard", () => ({ PwaInstallCard: () => null }));
vi.mock("./WhatsNew", () => ({ WhatsNewCard: () => null }));
vi.mock("./AccountSettings", () => ({
  useAccountSections: (shown: boolean) => {
    accounts.push(shown);
    return [{ id: "profile", label: "profile", icon: () => null, area: "account", content: null }];
  },
}));
import { takeBankReturn } from "@/components/accounts/plaid-link";
import { PersonalSettings } from "./PersonalSettings";

let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  set.mockClear();
  banks.asked = [];
  banks.on = true;
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  vi.unstubAllGlobals();
});
/** Both layouts are on the page at once, one of them hidden. */
const render = () =>
  act(async () =>
    root.render(
      <>
        <PersonalSettings mobile />
        <PersonalSettings />
      </>,
    ),
  );
const labels = () => [...container.querySelectorAll("nav button")].map((b) => b.textContent);

it("sends a bank's return on to Accounts, which can continue it once", async () => {
  localStorage.setItem("sprout-bank-link", JSON.stringify({ token: "earlier" }));
  window.history.replaceState(null, "", "/settings?oauth_state_id=abc");
  await render();
  expect(set).toHaveBeenCalledExactlyOnceWith({ webView: "accounts", mobileScreen: "accounts" });
  expect(window.location.search).toBe("");
  expect(takeBankReturn()).toMatchObject({
    token: "earlier",
    receivedRedirectUri: expect.stringMatching(/\/settings\?oauth_state_id=abc$/),
  });
  expect(takeBankReturn()).toBeNull();
});

it("keeps banks apart from Siri and WhatsApp, for people who have bank sync", async () => {
  await render();
  expect(set).not.toHaveBeenCalled();
  expect(banks.asked).toEqual([false, true]);
  expect(labels()).toEqual(expect.arrayContaining(["banks", "capture"]));
  banks.on = false;
  await render();
  expect(labels()).not.toContain("banks");
  expect(labels()).toContain("capture");
});

it("lists the account after the ledger, live only in the visible layout", async () => {
  accounts.length = 0;
  await render();
  expect(accounts).toEqual([false, true]);
  const headings = [...container.querySelector("nav")!.querySelectorAll("p")];
  expect(headings.map((p) => p.textContent)).toEqual(["personal", "account", "app"]);
});
