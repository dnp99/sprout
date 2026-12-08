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

The mobile ledger badge sits immediately before the avatar and shows **Personal**
or the current group name. It centers the label between the icon and chevron,
and Personal uses a filled person icon. Tapping it expands to a full-width
**Personal / Groups** toggle while preserving the header height. The desktop
switcher sits at the top of the sidebar and reads **Personal** or **Switch**.
The desktop Group name sits below the page title and can wrap. The compact
desktop rail keeps the trigger's icon and full accessible name. The mobile
badge and menu rows keep a consistent size across names. Truncated names remain
available to assistive technology and through tooltips.

The [account and ledger navigation guide](account-and-ledger-navigation.md#ledger-switcher)
describes the menu routes, focus behavior and group management entry.

Group headers use a subtle tint, and the switcher uses a people icon with a
stronger fill from the active appearance’s palette.

The [transaction save action](shared-transaction-entry.md) names the ledger
immediately above the button. The cue uses the active transaction adapter’s
destination and is translated in all four locales.
