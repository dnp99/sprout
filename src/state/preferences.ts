import type { StoreApi } from "zustand/vanilla";
import { savePreferencesApi } from "@/lib/api";
import {
  applyTheme,
  applyVisualTheme,
  persistPref,
  persistVisualTheme,
  resolveTheme,
} from "@/lib/appearance";
import { writeLocalePrefCookie } from "@/lib/locale";
import type { Preferences } from "@/lib/user/preferences";
import type { AppStore } from "./types";

/** Choices the device keeps a copy of, since it has to know them before the account loads or
 *  the page would flash the default. */
type DeviceChoices = Pick<Preferences, "visualTheme" | "colorMode" | "language">;

/** Apply these to the device and return the state that goes with them. For a language,
 *  `LocaleSync` then has the server render the page again. */
function applyToDevice({ visualTheme, colorMode, language }: DeviceChoices): Partial<AppStore> {
  if (visualTheme) {
    applyVisualTheme(visualTheme);
    persistVisualTheme(visualTheme);
  }
  if (colorMode) {
    applyTheme(resolveTheme(colorMode));
    persistPref(colorMode);
  }
  if (language) writeLocalePrefCookie(language);
  return {
    ...(visualTheme && { visualTheme }),
    ...(colorMode && { themePref: colorMode, theme: resolveTheme(colorMode) }),
    // Only the server can tell which language "system" stands for.
    ...(language && { localePref: language, ...(language !== "system" && { locale: language }) }),
  };
}

export function preferenceActions(
  set: StoreApi<AppStore>["setState"],
  get: () => AppStore,
): Pick<AppStore, "savePreferences"> {
  /** The last save of each preference, so a slow one can't undo a newer choice. */
  const latest: { [key in keyof Preferences]?: symbol } = {};
  return {
    savePreferences: async (choice) => {
      const { user: before, visualTheme, themePref, localePref } = get();
      const save = Symbol();
      const keys = Object.keys(choice) as (keyof Preferences)[];
      for (const key of keys) latest[key] = save;
      /** Of these values, those this save still decides, for the person who made it. */
      const current = (values: Preferences): Preferences =>
        get().user.id === before.id
          ? Object.fromEntries(
              keys.filter((key) => latest[key] === save).map((key) => [key, values[key]]),
            )
          : {};
      const show = (saved: Preferences, device: DeviceChoices) =>
        set({ user: { ...get().user, ...saved }, ...applyToDevice(device) });

      show(choice, choice);
      if (!before.id) return;
      try {
        await savePreferencesApi(choice);
        // A refresh that began before the save may have brought the old values back.
        const saved = current(choice);
        show(saved, saved);
      } catch (error) {
        show(current(before), current({ visualTheme, colorMode: themePref, language: localePref }));
        throw error;
      }
    },
  };
}

/** Whenever the account loads, use the theme and language chosen on any of the person's devices.
 *  An account that never chose one leaves the device as it is, as does signing out. */
export function followAccount(store: StoreApi<AppStore>) {
  store.subscribe(({ user, visualTheme, themePref, localePref }, previous) => {
    if (user === previous.user) return;
    const device: DeviceChoices = {
      visualTheme: user.visualTheme !== visualTheme ? user.visualTheme : null,
      colorMode: user.colorMode !== themePref ? user.colorMode : null,
      language: user.language !== localePref ? user.language : null,
    };
    if (Object.values(device).some(Boolean)) store.setState(applyToDevice(device));
  });
}
