"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDesktop } from "@/hooks/useDesktop";

const HEADER_ACTIONS_ID = "page-header-actions";

/** Empty spot on the right of a desktop page header. A view fills it with
 * <HeaderActions>, so per-view controls (e.g. Import/Export) sit on the title
 * row without the shell knowing about each view's state. */
export function HeaderActionsSlot() {
  return <div id={HEADER_ACTIONS_ID} className="flex items-center gap-2.5" />;
}

const PhoneLayout = createContext(false);

/** Wraps the Personal phone layout, which stays mounted but hidden on desktop. Without
 * this, a page both layouts share would put its controls in the header twice. */
export function PhoneHeaderActions({ children }: { children: ReactNode }) {
  return <PhoneLayout.Provider value={true}>{children}</PhoneLayout.Provider>;
}

/** Renders `children` into the header slot on desktop. Falls back to rendering
 * in place when there's no slot (mobile, or a shell without one), so the
 * control is never lost. Portals keep React context, so a TabList moved up
 * here still talks to its Tabs below. */
export function HeaderActions({ children }: { children: ReactNode }) {
  const wide = useDesktop();
  const desktop = !useContext(PhoneLayout) && wide;
  // The slot is plain DOM owned by the shell. React re-reads this snapshot
  // after commit, so a slot mounted in the same render is picked up at once.
  const slot = useSyncExternalStore(
    noopSubscribe,
    () => (desktop ? document.getElementById(HEADER_ACTIONS_ID) : null),
    () => null,
  );
  return slot ? createPortal(children, slot) : <>{children}</>;
}

const noopSubscribe = () => () => {};
