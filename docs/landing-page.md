# Landing page & entry routing

Sprout serves a **public marketing landing page at `/`** to signed-out
visitors, and forwards signed-in users straight to their dashboard.

## Route model

| Route                                      | Signed out                                                             | Signed in                        |
| ------------------------------------------ | ---------------------------------------------------------------------- | -------------------------------- |
| `/`                                        | Marketing landing ([`Landing`](../src/components/landing/Landing.tsx)) | Server redirect → `/home`        |
| `/privacy`, `/terms`, `/security`, `/data` | Public legal / trust pages in the marketing shell                      | Same public legal / trust pages  |
| `/login`                                   | Login form; `/login?mode=signup` opens the sign-up form                | Client redirect → `/home`        |
| `/home`, `/transactions`, …                | Client redirect → `/login`                                             | The app (`WebApp` / `MobileApp`) |

The redirect on `/` happens **server-side** in
[`app/(public)/page.tsx`](<../src/app/(public)/page.tsx>): it reads the session cookie with
[`getSessionUser()`](../src/lib/auth/currentUser.ts) and `redirect("/home")`s
before rendering, so a logged-in visitor never sees a flash of the landing page.
Section routes and `/login` still go through the client
[`AppShell`](../src/components/AppShell.tsx) auth boundary.

## The landing page

[`Landing.tsx`](../src/components/landing/Landing.tsx) composes server-rendered
sections from [`src/components/landing/`](../src/components/landing/) inside
[`MarketingShell`](../src/components/landing/MarketingShell.tsx), the header and
footer shared with the [legal pages](legal-pages.md):

| Section    | File               | Says                                                          |
| ---------- | ------------------ | ------------------------------------------------------------- |
| `#top`     | `Hero.tsx`         | Type what you spent, see what's left, with a working demo     |
| `#add`     | `WaysIn.tsx`       | Siri, WhatsApp, receipt photo and CSV, each beside its record |
| `#groups`  | `SharedBudget.tsx` | One household expense, split and owed                         |
| `#month`   | `MonthView.tsx`    | Budget, trends and bills                                      |
| `#privacy` | `Details.tsx`      | What happens to data, including what AI reads                 |
| `#pricing` | `Details.tsx`      | Sprout is free; Plus is planned                               |
| `#faq`     | `Details.tsx`      | Native `<details>` questions                                  |

### The demo ledger

[`LedgerDemo`](../src/components/landing/LedgerDemo.tsx) is the only client
component. It runs `parseCapture()`, the same parser Siri and WhatsApp capture
use, so it can't promise something the product doesn't do. Its category words are
a short demo list in [`demo.ts`](../src/lib/landing/demo.ts); the app uses rules,
history and AI instead. Nothing typed is sent, saved or tracked.

### Previews are live markup

Every preview is built from [`preview.tsx`](../src/components/landing/preview.tsx)
rather than a screenshot. Screenshots went stale after each Home change and showed
one palette inside another; markup follows the visitor's theme and mode. Amounts
are integer cents through `formatMoney()`, and the group example uses the app's own
`allocate()`. Names are fictional. Previews show no spending predictions, because
the app has none.

### Look

- **Stage:** `.landing-stage` in [`landing.css`](../src/app/landing.css) uses the
  navigation rail colours as the backdrop for the demo, the Groups section and the
  login panel. Light Cozy lifts its rail colour so small text keeps 4.5:1.
- **Buttons:** primary actions sit on the canvas or a card, never directly on the
  stage, because Vibrant's primary and rail are the same navy.
- **Type:** Geist, left-aligned, with rules between rows instead of a card grid.
- **Icons:** `EntitySymbol`, plain, as in the app.

### Keeping it true

Copy here makes claims about the product. When a feature changes, check the
matching section, the pricing list and the questions. In particular, list a feature
as paid only when the code charges for it, and keep "What happens to your data" in
step with what is sent to Anthropic
([receipts](receipt-scanning.md), [import](csv-import.md), [capture](capture-api.md)).

The page is English only; see [i18n](i18n.md). In-page links use
[`AnchorLink`](../src/components/landing/AnchorLink.tsx), which skips the history
entry so Back works after visiting `/login`.

## The login page

Login is a page rather than a dialog: Google sign-in leaves and returns, group
invitations and signed-out redirects need an address, and password managers work
best there.

- [`AuthGate.tsx`](../src/components/auth/AuthGate.tsx) holds `AuthFrame`, the
  form with a product preview beside it on desktop. Login, sign-up, forgot
  password and reset password all use it. One form serves every width.
- `SIGNUP_HREF` in [`entry.ts`](../src/lib/auth/entry.ts) is the link for every
  "Create account" action. The store's bootstrap reads it through
  `initialAuthStep()` before the form first appears, so visitors never see the
  login form flash.
- All text, including the preview, comes from the `auth` messages in the four
  locales.
