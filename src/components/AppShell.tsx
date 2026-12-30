"use client";

import { GoogleLinkFeedback } from "./auth/GoogleLinkFeedback";
import { LoadingStatus } from "@/components/ui/LoadingIndicator";

import { WhatsNewPrompt } from "@/components/settings/WhatsNew";
import { PwaSignInPrompt } from "@/components/settings/PwaSignInPrompt";
import { useSessionResume } from "@/hooks/useSessionResume";
import { LineSymbol } from "@/components/ui/LineSymbol";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { GroupApp } from "@/components/groups/GroupApp";
import { MoveToGroupDialog } from "@/components/groups/MoveToGroupDialog";
import { groupReturnPath, isGroupPath } from "@/lib/groups/navigation";
import { AuthGate } from "@/components/auth/AuthGate";
import { CategorySetup } from "@/components/auth/CategorySetup";
import { PhoneHeaderActions } from "@/components/shared/HeaderActions";
import { MobileApp } from "@/components/mobile/MobileApp";
import { WebApp } from "@/components/web/WebApp";
import { useRouteSync } from "@/components/useRouteSync";
import { SECTION_PATHS } from "@/lib/nav";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";

/**
 * Root frame. Until the auth/onboarding flow finishes it shows the auth
 * experience (full-screen on phones, split-screen on desktop). Once done, the
 * same data renders as the mobile app below `lg` and the web dashboard at `lg+`.
 *
 * The persistent workspace layout renders this component. It owns the auth boundary — `/login` when
 * signed out, a section route (`/home`, `/transactions`, …) when signed in — and
 * delegates section-to-section navigation to `useRouteSync`, which keeps the URL
 * in step with whichever surface is visible.
 */
export function AppShell() {
  const { flowStep, loaded, loadError, askCategorySet, refresh } = useStore(
    useShallow((s) => ({
      flowStep: s.flowStep,
      loaded: s.loaded,
      loadError: s.loadError,
      askCategorySet: s.askCategorySet,
      refresh: s.refresh,
    })),
  );
  const pathname = usePathname();
  const router = useRouter();
  const authed = flowStep === "done";
  const clearGroup = useStore((s) => s.clearGroup);
  const groupRoute = isGroupPath(pathname);
  useSessionResume(groupRoute);
  useRouteSync(authed && !groupRoute);
  useEffect(() => {
    if (!groupRoute) clearGroup();
  }, [groupRoute, clearGroup]);

  useEffect(() => {
    if (flowStep === "booting") return; // auth check still in flight
    if (!authed && pathname !== "/login") {
      if (groupRoute) {
        try {
          const invite = new URLSearchParams(window.location.search).get("invite");
          if (invite) sessionStorage.setItem("sprout-group-invite", invite);
        } catch {
          /* Code can be pasted again if storage is blocked. */
        }
        router.replace(
          `/login?returnTo=${encodeURIComponent(groupReturnPath(pathname) ?? "/groups")}`,
        );
      } else router.replace("/login");
    } else if (authed && !groupRoute && !SECTION_PATHS.includes(pathname)) {
      // Signed in but off a section route (e.g. `/`, `/login`, unknown) — land
      // on the dashboard.
      const target = groupReturnPath(new URLSearchParams(window.location.search).get("returnTo"));
      router.replace(target ?? "/home");
    }
  }, [flowStep, authed, pathname, groupRoute, router]);

  // Initial auth check in flight — auth is still unknown, so show a neutral brand
  // loader rather than the authenticated app skeleton (which would flash the
  // dashboard chrome at signed-out visitors before we bounce them to login).
  if (flowStep === "booting") {
    return <BootLoader />;
  }

  // A redirect to the correct route is pending — bridge with the neutral loader
  // so we don't flash the wrong screen (e.g. the app at /login) for a frame.
  const onRightRoute = authed
    ? groupRoute || SECTION_PATHS.includes(pathname)
    : pathname === "/login";
  if (!onRightRoute) {
    return <BootLoader />;
  }

  if (flowStep !== "done") {
    return <AuthGate />;
  }

  if (groupRoute)
    return (
      <div data-ledger-context="group" className="min-h-[100svh] bg-bg text-ink">
        <GroupApp key={pathname.split("/")[2] ?? "directory"} />
        <GoogleLinkFeedback />
        <PwaSignInPrompt />
        <WhatsNewPrompt />
      </div>
    );

  if (loadError) {
    return <ErrorScreen onRetry={refresh} />;
  }

  // Personal only: someone who arrived by a group invitation joins first and is asked when
  // they open their own ledger.
  if (askCategorySet) return <CategorySetup />;

  return (
    <>
      <div
        data-ledger-context="personal"
        className="flex min-h-[100svh] justify-center bg-bg text-ink lg:hidden"
      >
        <PhoneHeaderActions>
          <MobileApp loading={!loaded} />
        </PhoneHeaderActions>
      </div>
      <div className="hidden lg:block">
        <WebApp loading={!loaded} />
      </div>
      <div data-ledger-context="personal">
        <MoveToGroupDialog />
      </div>
      <GoogleLinkFeedback />
      <PwaSignInPrompt />
      <WhatsNewPrompt />
    </>
  );
}

/** Neutral, auth-agnostic loader for the phases where we don't yet know (or are
 *  changing) who the visitor is: the initial auth check and a pending route
 *  redirect. A signed-out visitor should never glimpse authenticated dashboard
 *  chrome before landing on login. */
function BootLoader() {
  return <Splash />;
}

/** Full-page loading remains neutral while authentication and data resolve. */
export function Splash() {
  return (
    <div className="flex min-h-[100svh] items-center justify-center bg-bg">
      <LoadingStatus size={48} />
    </div>
  );
}

/** Shown when the user is signed in but their data couldn't be loaded (API/DB
 *  error). Offers a retry rather than rendering an empty or fake dashboard. */
function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-8 text-center">
      <div className="text-5xl">
        <LineSymbol emoji="🌧️" size={40} />
      </div>
      <div className="mt-4 text-2xl font-bold text-ink">Couldn&rsquo;t load your data</div>
      <p className="mt-2 max-w-[340px] text-[14px] font-semibold text-muted">
        Something went wrong reaching Sprout. Check your connection and try again.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 rounded-2xl bg-primary px-6 py-3 text-[14px] font-semibold text-onprimary"
      >
        Try again
      </button>
    </div>
  );
}
