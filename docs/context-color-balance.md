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

The ledger switcher shows **Personal** or the active group’s name beside the
mobile page title and at the top of the desktop sidebar. The compact desktop
rail keeps the trigger's icon and full accessible name. The trigger opens the
same menu in both shells, with a checkmark and `aria-current="page"` on the
active ledger. The mobile trigger and popup rows keep a consistent size across
ledger names. Long names truncate visually and remain available to assistive
technology and through tooltips.

The [account and ledger navigation guide](account-and-ledger-navigation.md#ledger-switcher)
describes the menu routes, focus behavior and group management entry.

Transaction dialog headers show a group icon and group name, or a person icon
and Personal, beneath the title outside the scrolling form. These are destination cues, not changes to permission,
recording, splitting or saving behavior. All text uses the existing four locales.
