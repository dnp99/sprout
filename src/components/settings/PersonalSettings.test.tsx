import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const { desktop } = vi.hoisted(() => ({ desktop: { current: true } }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => desktop.current }));
vi.mock("./banks/BanksCard", () => ({ BanksCard: () => <i data-banks="" /> }));
vi.mock("./PersonalCategorySettings", () => ({ PersonalCategorySettings: () => null }));
vi.mock("./ConnectedApps", () => ({ ConnectedApps: () => null }));
vi.mock("./RulesPanel", () => ({ RulesPanel: () => null }));
vi.mock("./BusinessesPanel", () => ({ BusinessesPanel: () => null }));
vi.mock("./GettingStartedPanel", () => ({ GettingStartedPanel: () => null }));
vi.mock("./PwaInstallCard", () => ({ PwaInstallCard: () => null }));
vi.mock("./WhatsNew", () => ({ WhatsNewCard: () => null }));
import { PersonalSettings } from "./PersonalSettings";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

it.each([true, false])(
  "opens the bank section on return, in the visible layout only (desktop: %s)",
  async (isDesktop) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    Element.prototype.scrollIntoView ??= () => {};
    desktop.current = isDesktop;
    window.history.replaceState(null, "", "/settings?oauth_state_id=abc");
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () =>
      root.render(
        <>
          <div data-layout="phone">
            <PersonalSettings mobile />
          </div>
          <div data-layout="desktop">
            <PersonalSettings />
          </div>
        </>,
      ),
    );
    const cards = [...container.querySelectorAll("[data-banks]")];
    expect(cards.map((c) => c.closest("[data-layout]")?.getAttribute("data-layout"))).toEqual([
      isDesktop ? "desktop" : "phone",
    ]);
    act(() => root.unmount());
  },
);
