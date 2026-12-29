/** One small choice kept on this device. Works as a `useSyncExternalStore` source, so
 * every reader follows a change at once. When storage is blocked (private browsing) the
 * choice still holds until the page is reloaded. */
export interface DevicePreference {
  get: () => string;
  set: (value: string) => void;
  subscribe: (notify: () => void) => () => void;
}

export function devicePreference(key: string, fallback: string): DevicePreference {
  const listeners = new Set<() => void>();
  let unsaved: string | null = null;
  const fromAnotherTab = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listeners.forEach((notify) => notify());
  };
  return {
    get() {
      if (unsaved !== null) return unsaved;
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(value) {
      try {
        localStorage.setItem(key, value);
        unsaved = null;
      } catch {
        unsaved = value;
      }
      listeners.forEach((notify) => notify());
    },
    subscribe(notify) {
      if (!listeners.size) window.addEventListener("storage", fromAnotherTab);
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
        if (!listeners.size) window.removeEventListener("storage", fromAnotherTab);
      };
    },
  };
}
