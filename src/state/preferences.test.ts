import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { savePreferencesApi } from "@/lib/api";
import { createAppStore } from "./create-store";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  savePreferencesApi: vi.fn(async () => ({})),
}));

beforeEach(() => vi.stubGlobal("matchMedia", () => ({ matches: false })));
afterEach(() => {
  localStorage.clear();
  vi.mocked(savePreferencesApi)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.unstubAllGlobals();
});

const signedIn = (saved = {}) => {
  const store = createAppStore();
  store.setState({ user: { ...store.getState().user, id: "alex", ...saved } });
  return store;
};

it("draws the account's theme when it loads, and keeps it for the next visit", () => {
  const store = signedIn({ visualTheme: "cozy", colorMode: "dark" });
  expect(store.getState()).toMatchObject({ visualTheme: "cozy", themePref: "dark", theme: "dark" });
  expect(document.documentElement.dataset.visualTheme).toBe("cozy");
  expect(localStorage.getItem("sprout-visual-theme")).toBe("cozy");
  expect(localStorage.getItem("sprout-theme")).toBe("dark");
});

it("leaves the device's theme alone for an account that never chose one", () => {
  const store = createAppStore({ visualTheme: "elegant", themePref: "light" });
  store.setState({ user: { ...store.getState().user, id: "alex", visualTheme: null } });
  expect(store.getState()).toMatchObject({ visualTheme: "elegant", themePref: "light" });
});

it("shows a choice at once and sends only that choice", async () => {
  const store = signedIn();
  const saving = store.getState().savePreferences({ categoryIcons: "line" });
  expect(store.getState().user.categoryIcons).toBe("line");
  await saving;
  expect(savePreferencesApi).toHaveBeenCalledExactlyOnceWith({ categoryIcons: "line" });
});

it("goes back when the save fails, even to a theme only the device had", async () => {
  const store = signedIn();
  vi.mocked(savePreferencesApi).mockRejectedValueOnce(new Error("offline"));
  await expect(store.getState().savePreferences({ visualTheme: "elegant" })).rejects.toThrow();
  expect(store.getState().visualTheme).toBe("vibrant");
  expect(store.getState().user.visualTheme).toBeUndefined();
  expect(localStorage.getItem("sprout-visual-theme")).toBe("vibrant");
});

it("never lets an older failed save or refresh undo a newer choice", async () => {
  const store = signedIn({ visualTheme: "vibrant" });
  let fail!: (error: Error) => void;
  vi.mocked(savePreferencesApi).mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
  const first = store.getState().savePreferences({ visualTheme: "cozy" });
  const second = store.getState().savePreferences({ visualTheme: "elegant" });
  // A refresh that began before either choice.
  store.setState({ user: { ...store.getState().user, visualTheme: "vibrant" } });
  await second;
  fail(new Error("offline"));
  await expect(first).rejects.toThrow();
  expect(store.getState().visualTheme).toBe("elegant");
});

it("only changes the device while signed out", async () => {
  const store = createAppStore();
  await store.getState().savePreferences({ colorMode: "dark" });
  expect(store.getState().theme).toBe("dark");
  expect(savePreferencesApi).not.toHaveBeenCalled();
});
