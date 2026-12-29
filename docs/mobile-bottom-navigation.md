# Floating mobile navigation

Below 1024px, both ledgers render the same `LedgerMobileTabs` bar: a small centred
pill of [icons only](#icons-only) that floats over
scrolling content on a solid card surface (no backdrop blur). The active tab is a
**soft tinted pill** (`--primary-soft`) with the glyph in accent ink
(`--primary-ink`) — the same treatment as the desktop sidebar rail, so the two
surfaces read as one navigation system. This holds in every palette and mode:
Vibrant, Cozy and Elegant no longer override the active fill or ink, so the
capsule always comes from the palette's own `--primary-soft` / `--primary-ink`
(Group's in a Group ledger). Inactive items sit on the card surface
with muted ink. Buttons retain at least a 44px touch target and an inset
keyboard focus ring. Group uses a softened version of the theme's accent
outline around the full pill as a persistent ledger cue.

The four tabs, in order, are **Home, Transactions, Trends, Budget**. Home and
Transactions are the everyday pair; Trends and Budget answer "how am I doing?".
Settings is not a tab: it opens from the avatar, so no tab is highlighted on a
settings page. [Accounts](account-and-ledger-navigation.md#accounts) isn't a tab either: groups
share the bar and have no accounts, and most people have no bank sync. See [the account menu](account-and-ledger-navigation.md#account-access).

The glyphs are stroked **lucide** icons shared with the desktop sidebar through
`src/components/shared/nav-icons.ts` (`NAV_ICON`), so the two bars never drift:
house (Home), transfer arrows (Transactions), trend line (Trends) and pie
(Budget). On phones, the selected Home and Budget glyphs turn solid
(`NAV_ICON_SELECTED`); the arrows and trend line are open strokes with nothing to
fill, so they rely on the tinted pill and accent ink alone. The Budget tab is named
**Budget & goals**, and both pages highlight it.

The navigation measurement includes the gap below the pill and the safe-area
inset. The page scroller reserves that height at its end so the final content
can clear the overlay. Add, pagination and sticky review actions also use the
measurement to stay above the pill. The workspace hides the pill and drops its
scroll clearance when the on-screen keyboard is open.

## Icons only

The bar shows icons without visible labels, on every page and in both ledgers.
It is a centred pill, 248px wide with 44px targets, and looks the same at rest and
while scrolling: it doesn't shrink, grow or animate. The bar itself is narrow, not
just the pill, so records beside it stay tappable. The trade-off, accepted in
[plan 042](../plans/042-accounts-page.md), is that arrows and a grid say less to a
new person than "Transactions" and "Budget".

`LedgerMobileTabs` passes `collapsed` to `NavigationItem`, the same switch as the
collapsed desktop rail. Each tab therefore keeps its translated name for screen
readers (`aria-label`) and shows it as a tooltip under a mouse. On Transactions, press and hold shows it too
([details](mobile-transactions.md)). Keep these when
changing the bar: with no text, they hold the only words a tab has.

The floating Add button still leaves while scrolling down (`useScrollingDown`);
the bar no longer takes part in that.

## Tap reliability and performance (installed app)

Keep the floating bar simple so the first tap always switches tabs:

- **The whole bar takes touches and is never a scroll container.** Do not put
  `pointer-events: none` on the bar (with `auto` on the pill) or give it
  `overflow-x: auto`. Over the page scroller, iOS then routed the first tap to
  the scroller — stopping its momentum — instead of the tab, so tabs needed a
  second tap. The bar uses `overflow-x: clip`; its fixed
  width fits the four tabs on the narrowest phones.
- **No `backdrop-filter` on the pill.** The blur was barely visible at 94%
  opacity but had to be recomputed every frame content scrolled or faded in
  beneath it, which made tab switches (Home especially) feel slow on phones.
- **Hover tints are mouse-only.** The shared `.choice-item` hover lives in
  `@media (hover: hover)`, so touch screens never show a sticky tint that reads
  as a press that did nothing.

The header avatar uses primary fill and on-primary ink with a contrasting rim
on mobile. This keeps the account button visible on both ledger headers,
including the tinted Group header. Desktop uses its own account menu in the rail.
