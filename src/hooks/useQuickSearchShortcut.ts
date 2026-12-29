"use client";
import { useEffect } from "react";

const DIALOGS = '[role="dialog"], [role="alertdialog"]';

/** ⌘K on Apple keyboards and Ctrl+K elsewhere. On a Mac, Ctrl+K already deletes to
 * the end of a line while typing, so only the platform's own key counts. */
export function useQuickSearchShortcut(enabled: boolean, onOpen: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const apple = /Mac|iPhone|iPad/.test(navigator.platform);
    const open = (event: KeyboardEvent) => {
      const command = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (!command || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      // Ctrl+K moves to the browser's own search box in some browsers.
      event.preventDefault();
      // Never on top of an open editor, whose unsaved text it could lead away from.
      if (event.repeat || document.querySelector(DIALOGS)) return;
      onOpen();
    };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, [enabled, onOpen]);
}
