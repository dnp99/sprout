# Shared theme and ledger identity

Personal and Groups use the same palette for the selected visual theme and
light/dark mode. Cozy follows the [artwork palette](cozy-palette.md); Vibrant
uses its Sky Blue palette in both spaces. This supersedes the earlier green/orange
ledger color split, strict 65:35 color dominance and olive Group rail proposal.
Switching financial spaces must not look like changing the visual theme.

`globals.css` defines common shell, rail, action and surface-role tokens.
`cozy-workspaces.css` assigns those roles to existing panels. Equivalent controls,
calendar selections, account chrome and reporting menus inherit the same colors.
Category accents remain user data; status colors still communicate income,
warning and destructive actions. Personal and Group functionality stays separate.

## Persistent context

The ledger switcher sits immediately before the avatar in the mobile header
and at the top of the desktop sidebar. It reads **Personal** in the personal ledger and **Switch**
in a group. The full group name sits below the page title and can wrap. The compact desktop
rail keeps the trigger's icon and full accessible name. The trigger opens the
same menu in both shells, with a checkmark and `aria-current="page"` on the
active ledger. The mobile trigger and popup rows keep a consistent size across
ledger names. The mobile trigger centers its label between the icon and
chevron, and Personal uses a filled person icon. Names in the menu truncate
visually and remain available to
assistive technology and through tooltips.

The [account and ledger navigation guide](account-and-ledger-navigation.md#ledger-switcher)
describes the menu routes, focus behavior and group management entry.

Group headers use a subtle tint, and the switcher uses a people icon with a
stronger fill from the active appearance’s palette. The full name in the page
header identifies the group even when a menu row truncates it.

The [transaction save action](shared-transaction-entry.md) names the ledger
immediately above the button. The cue uses the active transaction adapter’s
destination and is translated in all four locales.
