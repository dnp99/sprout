import type { StoreApi } from "zustand/vanilla";
import { savePreferencesApi } from "@/lib/api";
import {
  applyTheme,
  applyVisualTheme,
  persistPref,
  persistVisualTheme,
  resolveTheme,
} from "@/lib/appearance";
import type { Preferences } from "@/lib/user/preferences";
import type { AppStore } from "./types";

type Theme = Pick<Preferences, "visualTheme" | "colorMode">;

/** Draw a theme and return the state that goes with it. It is also kept on the device, which
 *  has to know it before the account loads or the page would flash the default. */
function drawTheme({ visualTheme, colorMode }: Theme): Partial<AppStore> {
  if (visualTheme) {
    applyVisualTheme(visualTheme);
    persistVisualTheme(visualTheme);
  }
  if (colorMode) {
    applyTheme(resolveTheme(colorMode));
    persistPref(colorMode);
  }
  return {
    ...(visualTheme && { visualTheme }),
    ...(colorMode && { themePref: colorMode, theme: resolveTheme(colorMode) }),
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
      const { user: before, visualTheme, themePref } = get();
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
      const show = (saved: Preferences, theme: Theme) =>
        set({ user: { ...get().user, ...saved }, ...drawTheme(theme) });

      show(choice, choice);
      if (!before.id) return;
      try {
        await savePreferencesApi(choice);
        // A refresh that began before the save may have brought the old values back.
        const saved = current(choice);
        show(saved, saved);
      } catch (error) {
        show(current(before), current({ visualTheme, colorMode: themePref }));
        throw error;
      }
    },
  };
}

/** Whenever the account loads, draw the theme chosen on any of the person's devices. An
 *  account that never chose one leaves the device as it is, as does signing out. */
export function followAccountTheme(store: StoreApi<AppStore>) {
  store.subscribe(({ user, visualTheme, themePref }, previous) => {
    if (user === previous.user) return;
    const theme: Theme = {
      visualTheme: user.visualTheme !== visualTheme ? user.visualTheme : null,
      colorMode: user.colorMode !== themePref ? user.colorMode : null,
    };
    if (theme.visualTheme || theme.colorMode) store.setState(drawTheme(theme));
  });
}
