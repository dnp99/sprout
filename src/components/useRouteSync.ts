"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  pathForSection,
  sectionForMobileScreen,
  sectionForPath,
  sectionMobileScreen,
} from "@/lib/nav";
import { abandonMobileHistoryLayers, isMobileLayerBack } from "@/lib/pwa/mobile-history";
import { transactionLocation } from "@/lib/transaction-location";
import { useStore } from "@/state/store";

/** `true` at the `lg` breakpoint and up — i.e. the web surface is the visible
 *  one. Read via useSyncExternalStore so there's no setState-in-effect and no
 *  hydration mismatch (the server snapshot is mobile-first `false`). */
function useIsWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

/** Mirror section navigation into real URL paths (`/transactions`, `/settings`,
 *  …) for whichever surface is visible, and reflect the URL back into the store
 *  on deep link / refresh / back / forward — so browser history works on the web
 *  *and* mobile surfaces. The category filter rides along as `?cat=`.
 *
 *  Detail/transient mobile screens (transaction detail, add flows, search) don't
 *  change the path; they layer over their parent section. The auth guard in
 *  AppShell owns `/login` `/logout` `/` — this hook only drives section→section
 *  navigation, and only while signed in. */
export function useRouteSync(authed: boolean) {
  const { webView, mobileScreen, txnCategory, txnBusinessId, txnBusinessPeriod, set } = useStore(
    useShallow((s) => ({
      webView: s.webView,
      mobileScreen: s.mobileScreen,
      txnCategory: s.txnCategory,
      txnBusinessId: s.txnBusinessId,
      txnBusinessPeriod: s.txnBusinessPeriod,
      set: s.set,
    })),
  );
  const pathname = usePathname();
  const searchString = useSearchParams().toString();
  const router = useRouter();
  const isWide = useIsWide();

  // The section the *visible* surface is showing. Null when a mobile detail
  // screen is open — then we leave the URL parked on its parent section.
  const activeSection = isWide ? webView : sectionForMobileScreen(mobileScreen);

  const reconcilingUrl = useRef(false);

  // URL → store: hydrate on mount (deep link / refresh) and on back/forward.
  // Reflecting the URL sets *both* surfaces' nav so they stay coherent across a
  // resize. Reconciling never pushes a new entry: the store→URL effect below
  // finds the derived path already equal to the location.
  useEffect(() => {
    if (!authed) return;
    const applyFromUrl = (event?: PopStateEvent) => {
      if (event && isMobileLayerBack(event)) return;
      const section = sectionForPath(window.location.pathname);
      if (!section) return; // /login, /logout, unknown — the auth guard owns these
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("cat");
      set({
        webView: section,
        mobileScreen: sectionMobileScreen(section),
        ...(section === "transactions"
          ? {
              txnCategory: cat || "all",
              txnBusinessId: params.get("business") || "all",
              txnBusinessPeriod: params.get("scope") === "all" ? "all" : "month",
            }
          : {}),
      });
    };
    // The store→URL effect of this same commit still sees the previous store snapshot.
    // Skip it once, so returning from Groups cannot bounce between paths.
    reconcilingUrl.current = true;
    applyFromUrl();
    window.addEventListener("popstate", applyFromUrl);
    return () => window.removeEventListener("popstate", applyFromUrl);
  }, [authed, pathname, set]);

  // store → URL: push a path when the visible surface switches section (or its
  // category filter changes). Skip the first commit so mount-time hydration
  // isn't clobbered before it applies.
  useEffect(() => {
    // Cleared on every run. Both effects depend on `pathname`, so it never outlives its
    // commit: left set, it swallowed the next click and the address fell a page behind.
    const reconciling = reconcilingUrl.current;
    reconcilingUrl.current = false;
    if (reconciling || !authed || !activeSection) return;
    // Only drive section→section navigation; the auth guard places us onto a
    // section route first (from /login, /, or an unknown path).
    if (!sectionForPath(window.location.pathname)) return;
    let target = pathForSection(activeSection);
    if (activeSection === "transactions")
      target = transactionLocation(txnCategory, txnBusinessId, txnBusinessPeriod);
    if (target !== window.location.pathname + window.location.search) {
      // Desktop owns an internal scroll viewport and resets it before paint;
      // a later router scroll pass would visibly fight that stable boundary.
      if (!isWide) abandonMobileHistoryLayers();
      router.push(target, { scroll: false });
    }
  }, [
    authed,
    pathname,
    activeSection,
    txnCategory,
    txnBusinessId,
    txnBusinessPeriod,
    router,
    searchString,
    isWide,
  ]);
}
