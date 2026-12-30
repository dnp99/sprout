import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { MobileAccountHeader } from "./MobileAccountHeader";
import { MobileHeader } from "./MobileHeader";
import { GroupAccountHeader } from "@/components/groups/GroupAccountHeader";
import { openPersonalSettings, settingsPath } from "@/components/settings/open-settings";
import type { MobileScreen } from "@/lib/types";

const { goMobile, nav, push } = vi.hoisted(() => ({
  goMobile: vi.fn(),
  nav: { pathname: "/home" },
  push: vi.fn(),
}));
vi.mock("next-intl", () => ({
  useTranslations: (namespace?: string) => (key: string, values?: { name?: string }) =>
    key === "home.greeting" ? `Hi, ${values?.name}` : namespace ? `${namespace}.${key}` : key,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      user: { name: "Alex", greetingName: "Alex" },
      trendPeriod: "month",
      set: vi.fn(),
      goMobile,
    }),
}));
vi.mock("@/components/groups/ContextSwitch", () => ({
  ContextSwitch: ({ group, groupName }: { group?: boolean; groupName?: string }) => (
    <button type="button" aria-haspopup="menu">
      {group ? groupName : "Personal"}
    </button>
  ),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push }),
}));
vi.mock("@/components/shared/MonthStepper", () => ({ MonthStepper: () => <button>month</button> }));
vi.mock("@/components/shared/TransactionTools", () => ({
  TransactionTools: () => <button>transaction tools</button>,
}));
vi.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: () => <button aria-label="inbox.title" />,
}));
let root: ReturnType<typeof createRoot>, host: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  vi.unstubAllGlobals();
});
const tabs = [
  ["history", "transactions", "transactions"],
  ["categories", "budget", "budget"],
  ["goals", "goals", "goals"],
  ["trends", "trends", "trends"],
  ["settings", "settings", "settings"],
] as const;
it.each(tabs)("uses one page identity for Personal %s and Group %s", (screen, section, title) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  for (const group of [false, true]) {
    act(() =>
      root.render(
        group ? (
          <GroupAccountHeader
            id="maple-house"
            section={section}
            name="Maple House"
            disabled={false}
            beforeNavigate={() => true}
            settings={{ context: "group", onOpen: vi.fn() }}
          />
        ) : (
          <>
            <MobileAccountHeader screen={screen} />
            <MobileHeader screen={screen} />
          </>
        ),
      ),
    );
    expect(host.querySelectorAll("h1")).toHaveLength(1);
    expect(host.querySelector("h1")?.textContent).toBe(`nav.${title}`);
    expect(host.querySelector(".account-greeting")).toBeNull();
    const switchers = host.querySelectorAll('.transaction-page-identity [aria-haspopup="menu"]');
    expect(switchers).toHaveLength(1);
    expect(switchers[0].textContent).toBe(group ? "Maple House" : "Personal");
    expect(host.querySelector(".ledger-name")).toBeNull();
    expect(host.querySelector('[aria-label="settingsNavigation.accountMenu"]')).not.toBeNull();
  }
});
it.each([false, true])("uses the compact Overview identity on Home (group=%s)", (group) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      group ? (
        <GroupAccountHeader
          id="maple-house"
          section="overview"
          name="Maple House"
          disabled={false}
          beforeNavigate={() => true}
          settings={{ context: "group", onOpen: vi.fn() }}
        />
      ) : (
        <MobileAccountHeader screen={"home" as MobileScreen} />
      ),
    ),
  );
  expect(host.querySelector("h1")?.textContent).toBe("nav.overview");
  expect(host.querySelector(".transaction-page-identity")).not.toBeNull();
  expect(host.querySelector(".account-greeting")).toBeNull();
});
it("links to a Settings page, or moves the one already open", () => {
  expect(settingsPath("appearance", "/groups/maple-house")).toBe(
    "/groups/maple-house/settings#settings-appearance",
  );
  openPersonalSettings(null, false, push);
  expect(push).toHaveBeenCalledExactlyOnceWith("/settings", { scroll: false });
  window.history.replaceState(null, "", "/settings");
  openPersonalSettings("appearance", true, push);
  expect(push).toHaveBeenCalledOnce();
  expect(window.location.hash).toBe("#settings-appearance");
  window.history.replaceState(null, "", "/");
});
it("leaves an account opened over Settings for the section chosen in the menu", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  nav.pathname = "/settings";
  push.mockClear();
  window.history.replaceState(null, "", "/settings#settings-banks");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<MobileAccountHeader screen="accountDetail" />));
  act(() => host.querySelector<HTMLButtonElement>(".account-avatar-button")!.click());
  act(() => document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[0].click());
  expect(goMobile).toHaveBeenCalledExactlyOnceWith("settings");
  expect(push).not.toHaveBeenCalled();
  expect(window.location.hash).toBe("");
  nav.pathname = "/home";
  window.history.replaceState(null, "", "/");
});
