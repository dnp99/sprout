# Progressive Web App

Sprout is an installable, **online-first** PWA for Personal and Group ledgers.
Installation opens the same app in a focused window. Financial records still
come from the server; installation does not add offline access or queued writes.

## Identity and install behavior

Controller regression coverage in `src/lib/pwa/install-controller.test.ts`
verifies early bootstrap capture, one-use prompts under concurrent clicks,
accepted-but-not-yet-installed status, dismissal/rejection recovery, stale
promise isolation across replacement events and runtime teardown, insecure
contexts, and standalone display changes. Run it with
`npx vitest run src/lib/pwa/install-controller.test.ts`. These simulated browser
events verify controller behavior; native-device installation remains a separate
acceptance check.

[`src/app/manifest.ts`](../src/app/manifest.ts) defines one stable app identity
(`id: "/"`), `/home` start URL, root scope and standalone display. The declared
192px, 512px and maskable 512px PNGs are in `public/pwa/`; the SVG favicon and
Apple touch icon are also retained. The shared
[`root-document.tsx`](../src/app/root-document.tsx) provides Apple web-app
metadata and `viewport-fit: cover` for public and localized layouts.

[`root-document.tsx`](../src/app/root-document.tsx) captures an unusually early
install event in a short head bootstrap until hydration starts. Then
[`PwaRuntime`](../src/components/settings/PwaRuntime.tsx) starts a single
document-level controller from the shared root shell. It catches
`beforeinstallprompt` before a user visits Settings, shares the one-use event
between Personal and Group contexts, and clears listeners on teardown. The
controller trusts the browser event for native prompting; user-agent detection
only chooses written instructions. A consumed prompt cannot be reused. Accepted
requests remain pending until the browser reports installation or standalone
mode. Rejected native prompts return to a recoverable guidance state.

Personal and Group settings use the same
[`PwaInstallCard`](../src/components/settings/PwaInstallCard.tsx). It hides when
installation is unavailable or already active, never prompts automatically,
and offers platform guidance for iOS/iPadOS, macOS Safari and other browsers.
Copy states that an internet connection is needed. Native installation and
instructions still depend on the platform/browser; no browser is promised an
in-page install prompt.

## Shell, viewport and appearance

The shared PWA presentation runtime tracks the visual viewport when browser
chrome or the on-screen keyboard changes its size. Shared dialogs use that
visible viewport, trap keyboard focus, support Escape, restore focus and handle
nested scroll locks. Personal and Group shells add their safe-area insets at
navigation and bottom-action boundaries. The runtime also updates browser
`theme-color` metadata from the resolved CSS background, including explicit
theme and visual-palette changes. Static manifest/splash colors remain fixed
metadata; they cannot follow a later user preference.

These behaviors have source-level and local browser coverage only. Actual
installed launches, native keyboards, notches, home indicators, icon cropping
and browser chrome still require checks on physical supported devices.

## Session and freshness behavior

On a visible resume, focus, return from the back/forward cache, or reconnect,
[`useSessionResume`](../src/hooks/useSessionResume.ts) first checks the current
authenticated user. A revoked or changed account clears financial state and
requires sign-in again. For the same account, Personal read-only views refresh
when no editing surface is active. Group refresh signals go through the existing
group loader and preserve active drafts. Resume handling is read-only: it never
submits a mutation, repeats a settlement, recalculates Split, or schedules a
retry. Group polling remains an in-memory refresh mechanism, not offline sync.

The personal loader in
[`personal-loader.ts`](../src/state/personal-loader.ts) aborts superseded reads
and rejects late responses after logout or identity changes. `clearSessionState`
also clears group caches and financial state while preserving device-level
appearance, locale and edited-highlight preferences. Authenticated HTML/RSC,
API and CSV responses use `private, no-store`; versioned static assets keep
Next.js asset caching. These policies do not claim to erase browser history or
every in-memory snapshot.

## Storage and network boundary

A push-only service worker is registered after explicit notification opt-in. No
financial IndexedDB store, offline launch fallback,
Cache Storage strategy, persistent financial mutation queue or background sync is
implemented. Financial saves need a server response. Installation uses the
existing same-origin session cookie and does not bypass account, membership or
revision checks; an installed context may ask the user to sign in.

Offline use is not planned; the direction that included it
([plan 023](../plans/completed/023-together-fusion.md)) was discarded. If it is
ever revived, it needs a new plan covering explicit identity isolation,
freshness, conflict resolution, idempotent retry, unsent-work recovery and
storage-upgrade contracts. Do not treat installed mode or an online resume
refresh as offline support.

The [PWA plan](../plans/completed/016-installable-online-first-pwa.md) is complete.
Its offline section lists the contracts to settle before any offline work.
Physical-device checks are listed in
[mobile PWA experience](mobile-pwa-experience.md).

## Post-sign-in install offer

The authenticated `AppShell` mounts `PwaSignInPrompt` for both Personal and Group
routes after the sign-in/onboarding boundary. The themed, non-blocking card
appears only below the desktop (`lg`) breakpoint after a three-second settling
delay when the controller has a native
install event or specific iOS/iPadOS/macOS Safari installation guidance. Generic
browser guidance remains available in Settings. Installed/standalone,
unavailable and accepted-install states do not show the offer.

The offer reuses `PwaInstallCard`: native installation still requires pressing
Install, and How to install opens the existing platform instructions. Not now
closes the card. Showing it records only a timestamp in the device preference
`sprout-install-offer`, pausing future offers for seven days; an in-memory guard
also prevents repeats during document navigation if storage is blocked. Settings
installation remains available during this pause. No account or financial data
is stored, and installation does not enable offline financial writes. All copy
is localized, and semantic theme tokens apply to the card and instructions in
Vibrant/Cozy and light/dark modes.

## Push notifications

Installed-app notification consent, group activity alerts, weekly Sunday reminders,
session-bound subscriptions and required deployment secrets are documented in
[push-notifications.md](push-notifications.md). The push worker does not cache or
intercept financial requests.

Desktop replaces the automatic install card with [What’s new](whats-new.md);
phones show What’s new after the install card is closed.
The optional installation action remains in Settings on every surface.

## Installed icon artwork

Android/PWA PNGs and the generated Apple touch icon use fixed navy `#1f2a44`
with a white sprout. Shared brand constants live in `src/lib/pwa/branding.ts`;
the mark geometry is shared with the theme-aware favicon. Installed icons do
not track live theme changes because operating systems cache the artwork.

Run `npm run icons:generate` after changing installed brand artwork. This
regenerates 192px, 512px and full-bleed maskable 512px PNGs; the mark stays
inside the maskable safe zone. Versioned manifest icon URLs encourage cache
refreshes, and the manifest excludes the adaptive browser favicon. Existing
installs may need removal and reinstalling to display new artwork. The Apple
icon remains generated by Next at 180px. Manifest fallback chrome/splash colors
match the installed navy artwork; runtime browser chrome still follows theme.

## Mobile workspace scrolling and navigation

Both ledger shells now own one bounded visual-viewport page scroller with stable
bottom tabs. Scroll restoration, same-URL dialog Back layers, keyboard handling,
long-list rendering and device verification limits are documented in
[mobile PWA experience](mobile-pwa-experience.md). This supersedes earlier
assumptions that the mobile document owns page scrolling. Offline writes remain
unsupported.
