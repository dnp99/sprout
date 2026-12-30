# Settings layout

Personal and Group ledger Settings use `SettingsWorkspace`. Desktop (1024px
and wider) has a 220px section navigation column and a bounded content column,
inside a 1120px maximum workspace. Phones start at a grouped index; choosing a
row opens one section with Back to settings. Existing palette tokens, panel
radii and action styles remain in charge of appearance.

## Destinations and scope

Both ledgers offer Categories and Categorization rules in their Ledger group.
Personal also offers Businesses and Siri & WhatsApp (`#settings-connected-apps`), and, for
people with [bank sync](bank-sync.md#accounts-page), Banks, which lists each bank with its
accounts and is where banks are connected and disconnected. Group adds Group details,
Members & invitations and Activity. Help & app contains Personal learning and
checklist access and a shared App & updates destination. Installation is shown
only when the existing PWA controller makes it available. Group "Leave or
archive" (`#settings-management`) contains archive/reopen, leave, create and join
controls. See [Group sections](#group-sections).

Your account (`#settings-profile`, `-security`, `-appearance`, `-notifications`)
comes first on both ledgers' pages, then the ledger's sections, then Help & app
(`AREAS` in `SettingsWorkspace`), so desktop opens on Profile. `ProfileCard` shows what Edit can
change, the Personal emoji, name and budget cycle, with the email. The
avatar and desktop Account menus open this page, or its Appearance section. See
[account access](account-and-ledger-navigation.md#account-access).
Appearance also contains the existing on-device edited-record highlight
preference, now using the shared Toggle. Log out is only in those menus. Capture
credentials belong to the user; their records still target Personal. The capture
section explicitly states that scope and keeps advanced setup in its guide.

## Group sections

[`GroupSettings`](../src/components/groups/GroupSettings.tsx) lists the sections;
each panel is its own file beside it. Permissions are enforced on
the server ([groups.md](groups.md)).

- **Members are told, not left with a gap.** Where only the owner has a control,
  `OwnerOnlyNote` names the owner to ask. Group details lets
  every member change the name and icon, and shows members the owner and member count.
- **Every change to someone's access is confirmed.** Remove, Make owner, Leave and
  Archive open a dialog titled with the action. Remove and Leave give the
  balance. An owner leaving is told who takes over, or that the group will be
  archived; [`nextOwner`](../src/lib/groups/succession.ts) decides both the
  message (`nextOwnerId`) and the actual handover.
- **Members** marks "You" and shows each overall balance. Former members sit in a
  closed list with Invite back.
- **Invites** lead with the link; the raw code is behind "Use a code instead" and
  opens by itself if copying fails. A link disappears once it is used or revoked.
- **Activity** groups events by the reader's day and names who or what each one
  was about ([`activityView`](../src/lib/groups/activity-view.ts)). The raw
  before/after detail no longer leaves the server. Goals and recurring items are
  named from December 2026 on; events saved before that only say what was done.

## Navigation and drafts

Section URLs use `#settings-<id>`. The original `#connected-apps` onboarding
anchor is also accepted. Unknown fragments show the mobile index or desktop's
first section. Selection replaces the fragment without changing routes, queries,
ledger state or the outer Group navigation guards. Hash/popstate changes are
read on the current page. The mobile Back to settings button returns to the
index; browser Back retains the surrounding route's existing history behavior.

The first panel and visited panels remain mounted, with inactive content hidden
from display and focus. This preserves inputs, category expansion, and one-time
capture token displays across section switches and responsive resizing. Other
panels mount when first opened, avoiding unnecessary initial requests. Section
selection never submits a form. Group's busy state disables local navigation.
Opening a section focuses its accessible heading and scrolls to its top; Back
focuses the index. Returning to a section starts at its top and retains drafts.

## Long content and controls

Both category lists offer search against the full category path. Parents remain
visible for matching children; parent matches include their children. Child
lists start collapsed and open automatically while searching. Add, Organize and
existing editors keep their separate ledger data and permission behavior.

Both ledgers show the same rules screen ([category-rules.md](category-rules.md)).
It keeps its explanation behind How rules work, stacks fields on narrow screens
and uses the page scroller for the full list. Rule and capture creation/deletion
controls have at least 44px target heights. Personal Businesses keeps its card
on phones and opens Add and Edit in place
([business-activity-reporting.md](business-activity-reporting.md)). Group Activity reveals ten
more events at a time on desktop and mobile, capped at the existing newest 100
server-provided events.

## Verification

Navigation tests cover mobile index behavior, draft retention, responsive
switching, capture deep links, fragment updates and disabled group navigation.
Category tests cover path-specific edit labels; activity tests cover incremental
reveal and the 100-event cap. Account tests exercise responsive panel switching
without security submissions. No schema or accounting changes are involved.

Local verification passed ESLint, ES compatibility and catalog checks, the full
unit suite, focused settings/search regressions, and a Next.js production build.
Generated CSS contains the bounded workspace grid, responsive business form,
scroll offsets and disclosure indicators. Chrome smoke checks covered Personal
and Group desktop layouts, the 400px mobile index, 320px categories/rules and
Account appearance controls, plus Elegant light/dark and Cozy/Vibrant dark
surfaces. Real phones, installed PWA, every locale and the complete
palette/role/viewport matrix were not visually exercised. No production settings
were changed; local preview preferences were restored to Elegant/Light.
