# Floating mobile navigation

Below 1024px, both ledgers render the same `LedgerMobileTabs` bar: a small centred
pill of icons with labels that floats over
scrolling content on a solid card surface (no backdrop blur). The active tab is a
**soft tinted pill** (`--primary-soft`) with the glyph and label in accent ink
(`--primary-ink`) — the same treatment as the desktop sidebar rail, so the two
surfaces read as one navigation system. This holds in every palette and mode:
Vibrant, Cozy and Elegant no longer override the active fill or ink, so the
capsule always comes from the palette's own `--primary-soft` / `--primary-ink`
(Group's in a Group ledger). Inactive items sit on the card surface
with muted ink. Buttons retain at least a 44px touch target and an inset
keyboard focus ring. Group uses a softened version of the theme's accent
outline around the full pill as a persistent ledger cue.

The four tabs, in order, are **Home, Records, Trends, Budget**. **Records** opens
Transactions: the full word is too long for a tab on a narrow phone, so only the bar
shortens it (`nav.records`), and the page, desktop rail and everything else say
Transactions. Home and Records are the everyday pair; Trends and Budget answer "how am I doing?".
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

## Icons only while scrolling down

At rest every tab shows its label. On every page in both ledgers, scrolling down
keeps the bar on screen but drops the labels and narrows it into a small centred
pill, 248px wide. The labels return on scrolling up, at the top or end of the page, on
opening another tab, and when a tab receives keyboard focus. `useScrollingDown`
drives both this and the floating Add button, so they change together; the
difference is that Add leaves and the bar never does. Tabs keep their order, a
target of at least 44px and their accessible name, and records beside the pill stay
tappable. The bar's outer height stays the same, so the pager and the space reserved
at the end of the page don't jump. Reduced-motion settings remove the animation.

[Plan 042](../plans/042-accounts-page.md) made the bar icons only at all times; the
labels came back because icons alone say too little.

## Tap reliability and performance (installed app)

Keep the floating bar simple so the first tap always switches tabs:

- **The whole bar takes touches and is never a scroll container.** Do not put
  `pointer-events: none` on the bar (with `auto` on the pill) or give it
  `overflow-x: auto`. Over the page scroller, iOS then routed the first tap to
  the scroller — stopping its momentum — instead of the tab, so tabs needed a
  second tap. The bar uses `overflow-x: clip`; the narrow-phone rules keep the
  four tabs inside it.
- **No `backdrop-filter` on the pill.** The blur was barely visible at 94%
  opacity but had to be recomputed every frame content scrolled or faded in
  beneath it, which made tab switches (Home especially) feel slow on phones.
- **Hover tints are mouse-only.** The shared `.choice-item` hover lives in
  `@media (hover: hover)`, so touch screens never show a sticky tint that reads
  as a press that did nothing.

The header avatar uses primary fill and on-primary ink with a contrasting rim
on mobile. This keeps the account button visible on both ledger headers,
including the tinted Group header. Desktop uses its own account menu in the rail.
