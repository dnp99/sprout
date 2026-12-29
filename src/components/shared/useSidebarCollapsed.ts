"use client";
import { useSyncExternalStore } from "react";
import { devicePreference } from "@/lib/device-preference";

const preference = devicePreference("sprout-sidebar-collapsed", "0");

/** Set while a page has borrowed the sidebar's room; called if the reader takes it back. */
let onReopen: (() => void) | null = null;
const listeners = new Set<() => void>();
function setOnReopen(next: typeof onReopen) {
  if (onReopen === next) return;
  onReopen = next;
  listeners.forEach((notify) => notify());
}

/** Shrink the sidebar to icons for a page that needs the width. This never changes the
 * reader's own saved choice, which `restoreSidebar` returns to. */
export const stepSidebarAside = (whenReopened: () => void) => setOnReopen(whenReopened);
export const restoreSidebar = () => setOnReopen(null);

function subscribe(notify: () => void) {
  listeners.add(notify);
  const unsubscribe = preference.subscribe(notify);
  return () => {
    listeners.delete(notify);
    unsubscribe();
  };
}
const isCollapsed = () => onReopen !== null || preference.get() === "1";

/** The desktop rail remembers its compact state without making it part of the
 * app's server data. `useSyncExternalStore` keeps the server and hydration
 * snapshots aligned, then picks up a saved preference after the first paint. */
export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, isCollapsed, () => false);
  const toggle = () => {
    const reopened = onReopen;
    restoreSidebar();
    preference.set(collapsed ? "0" : "1");
    reopened?.();
  };
  return { collapsed, toggle };
}
