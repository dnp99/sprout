import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { StoreProvider, useStore } from "@/state/store";
import type { AppLocale, LocalePref } from "@/lib/locale";
import type { AppStore } from "@/state/types";
import { LocaleSync } from "./LocaleSync";

const refresh = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ refresh: () => refresh() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

it("asks the server for the page again once per change of language", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  let store!: Pick<AppStore, "set" | "locale">;
  const Probe = () => {
    const set = useStore((s) => s.set);
    const locale = useStore((s) => s.locale);
    store = { set, locale };
    return null;
  };
  const root = createRoot(document.createElement("div"));
  const render = (pref: LocalePref, locale: AppLocale) =>
    act(() =>
      root.render(
        <StoreProvider initialLocalePref="system" initialLocale="en-CA">
          <LocaleSync pref={pref} locale={locale} />
          <Probe />
        </StoreProvider>,
      ),
    );
  render("system", "en-CA");
  expect(refresh).not.toHaveBeenCalled();
  act(() => store.set({ localePref: "fr-CA", locale: "fr-CA" }));
  expect(refresh).toHaveBeenCalledOnce();
  // The refreshed page arrives and changes nothing more.
  render("fr-CA", "fr-CA");
  expect(store.locale).toBe("fr-CA");
  expect(refresh).toHaveBeenCalledOnce();
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
