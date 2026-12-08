# Floating mobile navigation

Below 1024px, both ledgers render the same `LedgerMobileTabs` bar. The pill
aligns with the header and page body at the shared 16px inset and floats over
scrolling content on a lightly translucent card surface. The active
capsule encloses a 24px illustration and its label in primary fill and on-primary ink.
Inactive items sit on the card surface with muted ink. Buttons retain at
least a 44px touch target and an inset keyboard focus ring.
Group uses a softened version of the theme's accent outline around the full pill as a
persistent ledger cue.

The five illustrations are a receipt, wallet, house, bar chart and gear.
Their outline and three fills use the ledger's theme tokens, with separate
active colors for contrast on the selected capsule. The wallet uses the localized
**Budget** label. Its accessible name remains **Budget & goals**, and both pages
highlight the same tab. Grid columns accommodate translated labels.
Transactions and Budget reserve extra space so their labels clear the curved
ends and keyboard focus ring.

The navigation measurement includes the gap below the pill and the safe-area
inset. The page scroller reserves that height at its end so the final content
can clear the overlay. Add, pagination and sticky review actions also use the
measurement to stay above the pill. The workspace hides the pill and drops its
scroll clearance when the on-screen keyboard is open.

The header avatar uses primary fill and on-primary ink with a contrasting rim
on mobile. This keeps the account button visible on both ledger headers,
including the tinted Group header. Desktop uses the existing account menu.
