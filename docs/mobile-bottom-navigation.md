# Floating mobile navigation

Below 1024px, both ledgers render the same `LedgerMobileTabs` bar. The pill
aligns with the header and page body at the shared 16px inset. The active
capsule encloses a 20px icon and its label in primary fill and on-primary ink.
Inactive items sit on the card surface with muted ink. Buttons retain at
least a 44px touch target and an inset keyboard focus ring.
Group uses the active theme's accent outline around the full pill as a
persistent ledger cue.

The Budgets tab uses the WalletCards icon. Phones below 768px display the
localized Budgets label, while wider layouts display Budget & goals. Both
use the full accessible name and highlight the same tab for Budget and Goals.
Grid columns accommodate translated labels. Transactions reserves extra space
beside its label so it clears both the curved ends and the keyboard focus ring.

The navigation measurement includes the gap below the pill and the safe-area
inset. Add and pagination use this measurement to clear the pill. The page
scroller reserves additional room for floating controls so the final record
stays reachable. The workspace hides the pill with its floating controls when
the on-screen keyboard is open.

The header avatar uses primary fill and on-primary ink with a contrasting rim
on mobile. This keeps the account button visible on both ledger headers,
including the tinted Group header. Desktop uses the existing account menu.
