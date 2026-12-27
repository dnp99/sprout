# Account and ledger navigation

All ledger contexts, palettes and device layouts share this navigation model.

## Compact search and explicit dates

Selection actions (Select/Done and page/matching/all-record choices) use a
shared `selection-action` fill: 32% active primary mixed into the card surface,
with a modest hover increase. Record checkboxes use borderless, pale peach/card
mixes only while unchecked. Native Group checkmarks and Personal primary-filled
checked states retain their existing appearance; keyboard focus remains visible.
The treatment applies to mobile/desktop and both appearance palettes. Other
checkboxes keep their existing treatment.

Personal and Group Transactions use the shared inline `SearchDialog` field on
mobile and desktop, leaving results visible during live query entry. Advanced
filters expand inline instead of covering the ledger. Slash focuses desktop
search. The Rules list shares this nonblocking entry. Search fields inside form
option pickers remain local to their editor.

Group search contains query, actual payer and date-scope controls. Personal
search retains categories, amount bounds, clear filters and saved views. The
legacy mobile Search destination reuses Transactions instead of maintaining a
second independent search page.

All dates is the initial scope. A month becomes inclusive first/last-day bounds;
an exact date uses the same start/end date. Existing saved custom ranges remain
available. An empty query never introduces an implicit selected-month filter.
Explicit calendar navigation still selects that month/day through the same date
bounds. Personal mobile summaries total the visible result set, excluding
internal moves and preserving reimbursement accounting.

Group bounds are validated server-side and intersect query, payer and kind
before pagination; invalid dates and reversed ranges are rejected. The store
sends bounds on every page request. Group authorization, ledger ownership and
integer-cent accounting are unchanged. Search/date regressions cover leap-year
month ends, inclusive edges, invalid dates, modal opening/dismissal and complete
ledger filtering.

## Transaction workspaces and group membership actions

On mobile and desktop, Personal and Group Transactions begin with the shared
`TransactionTools` row: Bills & recurring and Import & export. Group additionally
offers Split & Settle. Buttons wrap at narrow widths, retain 44px targets and
consume the active Cozy/Vibrant semantic tokens. These are navigation actions;
opening them never imports, exports or calculates a split automatically.

Bills, Import and Group Settlement routes highlight Transactions in the primary
navigation. Their direct URLs remain valid. Mobile Personal Import returns to
Transactions. The previous standalone sidebar destinations, Group More menu,
Personal Settings import link and mobile Home/Budget bills entry cards are
removed. Transactions also omits the Voice & Text entry on mobile and desktop;
capture remains available through Connected apps and onboarding tasks.

Personal and Group Settings embed `GroupDirectory` membership actions: standard
Create group / Join group buttons expand one matching form, at most 448px wide. Its
Create button waits for a name; an emoji alone is not one. The Groups page
(`/groups`) has the same two buttons beside its title, and `GroupCards` below:
emoji, name, members, this month's group spending and the reader's all-time
balance. Archived groups come last. The money comes from
`GET /api/groups/summaries?month=YYYY-MM` (`src/lib/groups/summaries.ts`), which uses
the group's own calculations. It is separate from the group list because the
switcher reloads that list on every open. If it fails, the cards still open their
groups. A user with no groups sees a short explanation with Create group as the
main action once membership loading completes. Direct invitations still open the explicit review/accept flow, even
for existing members. Embedded Settings controls never auto-redirect to a sole
group. Creation retains its retry identity and joining retains the disclosure
and explicit acceptance; navigation changes do not alter either permission flow.

The former `GroupSecondaryNavigation` is replaced by these scoped entry points.

## Account access

Desktop Personal and Group rails use a bottom Account menu instead of an avatar,
name, or greeting. Its Profile, Appearance, Security, and Notifications entries
open the corresponding existing account panels without leaving the ledger. Log
out is a separate final menu item using `/logout`. The collapsed rail keeps a
user icon with an accessible Account label. Keyboard arrows, Home/End, Escape,
and outside clicks support menu navigation and dismissal.

Mobile shows the page title/avatar above Personal / Groups on ledger tabs,
retaining the greeting on Home. The avatar opens `MobileAccountMenu`, the one
place phones reach settings from. It has two labelled parts, because they affect
different people:

1. **The open space**, headed by its name: Personal settings, or Group settings
   plus a **Members & invitations** shortcut. These go to the ledger's Settings
   page. The group directory has no open space, so it omits this part.
2. **Your account**: Profile, Security, Appearance and Notifications, each
   opening the account dialog at that section, then Sign out. Sign out stays
   pinned to the bottom edge of both the menu and the phone account dialog, so
   long sections never push it out of view.

Group entries use the same leave guard as the tabs and are disabled while a group
change is saving. `showSettingsSection` moves a Settings page that is already
open, because a router link to the current page would change nothing. Arrow keys,
Home and End come from `moveMenuFocus`, shared with the desktop account menu and
the ledger switcher. Existing account APIs, logout behavior, and permissions
remain unchanged.

## Ledger settings and planning navigation

Mobile tabs are Home, Transactions, Trends, Budget & goals. The current ledger's
Settings page opens from the avatar menu; desktop keeps Settings in its rail. Personal Settings contains budget, currency/cycle, import/export,
connected apps, merchant rules, businesses and setup/device support panels. Group
Settings retains membership, categories, splits and other existing Group controls.

Budget & goals is one navigation destination with an inner Budget/Goals switch.
The underlying pages, URLs, state and domain operations remain independent;
opening Goals highlights the shared planning navigation slot. Desktop uses the
same combined sidebar entry and inner switch. Existing direct Goals routes remain
valid. Group-only destinations remain in secondary navigation.

## Persistent record action

Mobile Home and Transactions display the floating calendar-styled Add record
control, including at the top of the page. Desktop Home has a
labelled Add transaction button in the page header (`QuickAddButton`) and desktop
Transactions uses its toolbar action. The calendar agenda no longer renders its own add button beside
Recent transactions, avoiding another duplicate in that card. Floating controls
retain palette-specific color/shape and stay above mobile bottom navigation and
safe areas. They use the existing active-ledger composer and disabled rules.

On phones the button fades out while the page scrolls down, so it doesn't cover
amounts and row menus. Scrolling up, reaching the top or the end of the page, or
moving keyboard focus to it brings it back (`src/hooks/useScrollingDown.ts`).
The bottom bar stays put and doesn't change. The button stays in the tab order, and reduced-motion settings
remove the fade. On phone Transactions the rows also fade out beneath the resting
button (`.record-action-fade`), so no visible row menu is half covered; that fade
leaves with the button.

This supersedes the earlier scroll-triggered floating-action behavior and the
older Settings → Appearance navigation described in earlier design notes.

## Calendar header action and Group Home title

On mobile, the Group Home name occupies a complete header row, centered in a
plain `bg-card` surface with the existing hairline border and 10px corners.
It has no decorative gradient, texture or shadow. Multiple-group selectors
reserve equal side padding so their chevron does not offset the name. Cozy and
Vibrant share the layout and use their own semantic colors; desktop retains its
compact tinted title.

The wider Add record action now occupies the calendar's former title/hint area,
next to the Week/Month control; neither heading nor hint is visually rendered.
Its background/ink use the same primary-soft/primary-ink tokens as the selected
agenda date segment, preserving the current palette's light orange or companion
context tint. It opens the existing composer for the selected calendar date.
The floating action remains on phone Home and Transactions; the former
wide shell-level action is removed. The calendar agenda still has no extra plus.

Group Home displays its actual group name in a bold, tinted title box instead of
Home plus a group-name subtitle. With multiple available groups this is the shared
Select list, routing through the existing context-preserving group switch. A
single group shows a static name box. Pending operations disable switching. Other
Group pages retain their section title and current group subtitle. These changes
apply to mobile and desktop and both appearance palettes.

## Logout control

Every sign-out control is `LogoutAction`: a 16px Lucide LogOut icon and translated
label in `--danger`, linking to `/logout`. In the account dialog it is an
`action-button` with the same red outline and hover wash as Delete, filling the
phone's bottom bar and the desktop section list. In the account menus it is a menu
row and takes the hover fill of the rows above it.

## Page-specific header controls

Record creation entry points appear only on Home and Transactions in Personal
and Group, on mobile and desktop. Home retains the calendar header action; both
pages retain the persistent floating action. Generic page headers no longer add
a duplicate record button to Budget, Goals, Bills, Import or Settings. Settings
headers never show a reporting month/date selector. Date controls on other
reporting pages retain their existing behavior.

## Independent month and week navigation

The arrows beside the month heading always change calendar months, landing on
the first day of the adjacent month. In Week view, a second pair flanks the
date-number row beneath the Monday–Sunday labels; these move seven days while
preserving the selected weekday. Crossing a month boundary updates the owning
ledger's month through its existing callback. Month view hides the week arrows.
Week arrows use the existing calendar-arrow shape and primary-soft/primary-ink
colors with a 16px glyph inside a 44×44px target in all palettes and responsive
layouts. Desktop grid side columns match those targets, keeping buttons and
focus rings clear of the seven day cells. Month arrows share the same minimum
target and inset focus geometry. Hover/pressed states use existing calendar/card
tokens and an inset themed edge; disabled arrows remain unchanged. Color/shadow
transitions respect reduced motion. Navigation and date-selection behavior are
unchanged.

Calendar cells keep the date in a fixed 27px upper slot with 6px top spacing.
The date uses a 12px line centered in its unchanged 27px highlight holder.
The amount/dash reclaims the holder's lower 7.5px and centers between the date
digit line's bottom edge and cell bottom border, rather than the holder bottom,
consistently in Week/Month and all palettes.

## Highlighted record actions

The calendar Add record action and persistent floating plus now use primary-ink
fill with canvas-colored text/icons, plus a subtle theme-derived halo and raised
shadow. This supersedes their earlier date-highlight soft fill. Hover and keyboard
focus reinforce their affordance; corners, dimensions, placement and disabled
behavior remain unchanged across ledgers, device layouts and palettes.

## Mobile calendar month-picker placement

Below 1024px, the calendar month label beneath Add record uses the shared
ReportDateControl, including its previous/next month arrows and month/year
dropdown. Group Home hides its duplicate title-row month control at this size;
Personal and Group use the same in-calendar control and their own existing month
state. Choosing a day in the picker selects that calendar day; month selection
lands on day one. Separate week arrows remain beside the date row. Desktop
headers and their original in-calendar month controls are unchanged.

Calendars and Spending insights use the shared month selector's rounded card,
centered date and muted arrows. The period controls still apply to their own
calendar or analysis.

## Mobile bottom-navigation selected state

### Trends, Budget and Goals on phones

Personal and Group Trends are the same [Trends page](trends-reports.md). Personal
and Group mobile Budget show the same month picker below the Budget / Goals
switch.

Group Budget and Goals use a two-column compact summary (`MobileReportStat`) and
quiet bordered detail surfaces. Budget summaries show saved pool, allocation,
spending and remainder; Goals show saved/target totals and total/reached counts.
These summaries describe saved data, not unsaved budget edits.

Mobile Personal and Group tabs use Transactions, Budget & goals, Home, Trends,
Settings order, placing Home in the center. Home uses a slightly heavier 2.5px
icon stroke; the other icons retain 2px strokes. Both appearances share this
arrangement. Desktop navigation is unchanged. Default app entry remains Home
(`/home` for Personal and the group root for Group), independently of tab order;
explicit deep links still open their requested destination.

The active mobile tab uses a soft tinted capsule around its icon. Goals
highlights the shared Budget & goals tab. See [floating mobile tabs](mobile-bottom-navigation.md).

### Mobile Group activity history

Group Settings initially renders the ten latest activity events on mobile.
“Load more” appends ten older events per click, stopping at the latest 100 or
when history runs out. The server's existing newest-first, 100-event snapshot
is reused without a refetch. Switching groups resets the visible count; live
updates preserve the expanded count. Desktop retains its existing full snapshot
view. This behavior is shared by Cozy and Vibrant and uses semantic theme tokens.

## Mobile density and account identity

Mobile page titles and month controls share one row. Month labels abbreviate on
phones (for example, Nov 2026) while previous/next targets remain 44px. The group
name stays below its title and truncates if necessary. Wider multi-period report
controls retain their own row; desktop month labels and layout are unchanged. Transaction browsing keeps secondary
workspaces (recurring, import/export, and Group split/settle) under **More**.
Personal category, sort, and additional type controls live in the search/filter
dialog; spent/income totals use a compact inline summary. Group AI categorization
is available within More. Desktop transaction tools retain their existing layout.

Home and Transactions keep one persistent mobile record action. Its transparent
dock sits 12px above the measured bottom navigation; only the button receives
touches. No opaque strip hides records, and bottom content padding keeps the
final row scrollable above the action. Mobile navigation shows icons only,
record metadata uses 12px text, and date/scope/report mode controls
provide touch targets of at least 44px. Both appearances share this geometry.

Desktop account access uses a bottom **Account** menu with a user icon and no
avatar, name, or greeting in the rail. Profile, Appearance, Security, and
Notifications open the existing account panels. Log out uses the same full-width
menu row layout and hover and keyboard focus fills, with danger ink below a
divider. It goes directly to the existing logout route. Collapsed rails retain the Account
icon. Mobile places the avatar beside the page title and ledger switcher.

### Mobile calendar amount labels

Phone calendar day cells use localized compact currency for totals of $1,000 or
more (for example, $1.4K), with a small horizontal inset. Smaller amounts retain
exact cents. The day’s accessible label, tooltip, selected-day summary and record
list retain full amounts. Desktop labels and all accounting stay unchanged.

## Shared palette, explicit context

Both ledgers share the selected visual theme and mode. The mobile switcher
shows the current ledger beside the avatar. Groups use a paler rail and
header, and the desktop Group header shows the group name below the page title. See [context color balance](context-color-balance.md).

### Floating mobile tabs

Personal and Group use a small centred floating pill of icons without visible
labels. The active tab has a soft tinted capsule. Every tab keeps its accessible
name (Budget's is Budget & goals) and a 44px touch target. See
[floating mobile navigation](mobile-bottom-navigation.md). The nav measurement includes
the gap below the pill and the safe area so Add and pagination clear the bar.
The mobile account avatar uses primary fill and on-primary ink so it stands
out beside the ledger switcher on both header surfaces.

Personal mobile Add opens the [shared transaction dialog](shared-transaction-entry.md)
over its originating screen, matching Group entry and retaining the active tab
beneath the modal. Both modes share the numbered keypad and field layout.

## Showing that a page is shared

A group page has to look shared before anyone reads it. Three signals do that, on
desktop and phones:

1. **Colour.** The desktop rail and the page header change: Personal has a deep rail,
   a group a pale one in the same colour family (apricot in Cozy). Phones have no rail, so the
   header and the switcher pill carry it. See
   [group ledger tokens](design-system.md#group-ledger-tokens).
2. **People.** `GroupMembersLine` sits under the page title with the active members'
   initials in overlapping circles and the member count. Desktop adds the group's
   name; on phones the switcher beside the title already has it. Five or more people
   show three circles and "+N". Hovering shows the names, and screen readers hear them.
3. **The switcher**, below.

Personal desktop headers show only the page title. This replaces the emoji and name
that sat above the title in both ledgers, which repeated the switcher next to it.

## Ledger switcher

The desktop sidebar trigger shows the current space name (truncated, full name in
its accessible label). A group has a small **Group** caption above its name;
Personal has none, because its name already says what it is. Both are 44px tall. Its menu lists Personal first, then a **Groups** heading
above the group ledgers, then **Create / join group**. Each group shows its
[emoji](groups.md#screens-and-navigation), or 👥. Personal shows the
person's own emoji, or 👤.

People choose the Personal emoji beside their name in Account → Profile. It is
stored in `users.personal_emoji`; null means the default, as for every account that
has not chosen one. It is an icon for the person's own space and is not sent to group
members. `PATCH /api/auth/me` accepts exactly one emoji or null.

The mobile page-title badge and desktop sidebar use the same `ContextSwitch`.
On mobile, the badge shows **Personal** or the current group name. Both open the
same menu in one tap: Personal, the groups, then **Create / join group**. The
header never changes shape.

The badge is outlined with the control edge (`--control-border`, else `--muted`) in every
appearance, not the hairline `--border`. Its fill nearly matches the headers it sits on, so
the outline is what shows it can be pressed.

The switcher loads the groups as soon as it is on screen (`groupListReady` in the
store), so the menu opens complete. Opening it refreshes the list quietly. Only a
first open that outruns that request shows a placeholder, sized like one group so
the menu does not jump. If the first load fails the menu says so, and Personal and
the group directory remain available. The portaled menu avoids clipping and
retains the trigger's ledger theme.

Links pass through the shared context route mapping. Budget, Goals,
Transactions, Trends and other equivalent sections carry over to the
destination ledger. Group-only Split & settle opens Personal Home when
switching to Personal. The group directory retains the intended destination
section when creating or joining a group. The selected ledger carries a
checkmark and `aria-current="page"`.

The trigger has a 44px minimum target in both shells. On phones the
trigger keeps a resting width and grows with a longer ledger name into the space the
page title leaves; the name is cut only once that row is full. Arrow keys, Home and End
move between menu items; Escape returns focus to the trigger. Outside clicks
and viewport movement dismiss the menu. Group selections use the same
settlement draft guard and navigation cleanup as sidebar and bottom navigation.
Modified links retain native browser behavior. The avatar and desktop Account
menu open account settings independently of the switcher.

## Category management in ledger settings

The Group category management panel uses the shared peach/orange surface token
to match the Group settings palette, including its existing dark-mode variant.
Individual category accent colors remain category-owned.
The Personal category management panel uses the shared mint/green surface token
in both appearances and layouts, with the token's existing dark-mode color.

Personal Budget uses one tracking summary with its existing budget editor pencil.
The duplicate budget/currency/cycle configuration card is removed. The tracking
summary occupies the top of mobile Budget, above Expenses/Income, and remains
visible for both tabs; desktop keeps it in the budget sidebar. Each appearance
uses its existing summary surface (golden in Cozy), with identical content and
behavior across light/dark modes.

Group creation and joining are available only in Group mode: the group
directory (for users without a group or following an invitation) and Group
Settings. Personal Settings does not render the group directory or its creation
and invitation forms. This applies to mobile and desktop in both appearances.

On mobile and desktop, Personal Settings includes a Categories panel with add,
edit/delete and Organize categories actions. The personal Budget page no longer
has an Organize categories entry; contextual category and budget editing remains
available while reviewing a budget. Group Settings retains its group category
panel with the same actions. These controls use semantic tokens in both Cozy and
Vibrant appearances.

Personal categories belong to the signed-in user (`categories.user_id`); group
categories belong to one group (`group_categories.group_id`). Both start from
`DEFAULT_CATEGORIES`, copied into separate records at creation. Custom additions,
renames, ordering, hierarchy, merges and deletion stay in their originating ledger.
Creating a group does not copy the user's custom personal categories, and later
changes to defaults in either ledger do not sync to another ledger.

## Desktop transaction workspace

Bills & recurring is temporarily omitted from the shared transaction toolbar
on mobile and desktop in both ledgers. Import/export and Group settlement
actions remain. The recurring feature, routes, forms and saved data are intact.

The Select/Done toggle sits with the business scope beside the table's kind
filters. Search and Add remain in the upper action toolbar. Business scope's
empty-assignment option is labeled Unassigned; it retains the existing no-business
filter value and behavior in every locale.

Personal desktop Transactions groups related workspace links, categorization,
search, selection and Add transaction into one wrapping toolbar. Transaction
kind chips and business scope share the next row; optional business summaries
and reimbursement information keep their existing rules. Add transaction uses
the existing reset/open action. Its prior floating button is removed only from
desktop Transactions, keeping the visible-total footer unobstructed. Home and
mobile record actions are unchanged.

Header and row columns share responsive minimum widths, including a dedicated
date column. Fixed row height is 64px through the same exported constant used by
virtualization. Reporting date and recorded timestamp stay within two lines;
the timestamp truncates on narrow widths and retains its full title. Notes sit
under merchant names, and category/source selectors stay editable with quieter
borderless controls and visible hover/focus feedback. Footer totals remain
nonshrinking. These layout changes apply to all three themes, preserving palette
colors and 44px controls. Mobile layouts and accounting/search behavior are
unchanged. Styling is scoped in `desktop-transactions.css`.

## Import/export placement

Desktop Personal and Group sidebars include Import & export immediately after
Transactions in the upper navigation list, including collapsed icon navigation.
It has its own active state; desktop transaction toolbars omit its duplicate
button. Group routing and pending-operation guards stay in the existing shell.
Mobile keeps Import & export in the transaction tools area as a direct action,
without a More dropdown. Group settlement and any categorization child action
remain visible there. Bills & recurring stays hidden from these toolbars. This
placement is shared across all themes; mobile bottom navigation is unchanged.

## Inline ledger search

Personal and Group now render the shared search field inline on desktop and
mobile. Text updates the existing query state live, leaving matching records
visible; no modal, scrim or focus trap covers them. The search component keeps
its historical `SearchDialog` export for callers, but uses an inline control.
The desktop slash shortcut focuses the field, and Clear resets the query while
keeping focus. Filters are a collapsed-by-default inline disclosure beneath the
field, with an explicit close button. Existing business, payer, category, date,
amount and saved-view controls retain their filtering rules and values when
collapsed. Search uses a full ledger row on narrow Group layouts instead of the
former icon-sized tools cell. No backend or pagination semantics change.

### Desktop selection entry

Desktop Personal and Group Transactions expose checkboxes directly; Select/Done
is reserved for mobile. Personal bulk actions appear after checking rows. Group
page/matching selection controls remain available with the always-visible desktop
checkboxes. Mobile selection behaviour is unchanged.

### Mobile result selection

Personal and Group ledgers share a count/Select bar above results, separate from
full-width live search. Selection shows the selected count, Select all and Done.
Group selection retains its existing bulk limit. Personal bulk controls sit after
the records and stick above bottom navigation in a bounded scrollable panel.
The shared search input hides native WebKit cancel decoration, retaining one
accessible Clear search button.

### Totals emphasis and desktop filter typography

Desktop totals use the shared transaction-total-bg token across themes: soft gold for
Elegant and each theme’s own primary-soft selection surface for Cozy/Vibrant,
resolving against each dark surface. Desktop live search uses 13px text and advanced filter
fields/Clear filters use 12px, matching surrounding controls. Mobile editable
fields retain 16px to avoid automatic input zoom.

### Responsive account dialog

Account settings shares Profile, Security, Appearance (including language), and
Notifications across both ledger contexts and all three appearances. On mobile,
Profile starts expanded and the sections are single-open disclosures with 44px
minimum targets. On desktop, a left navigation column selects one content panel;
opening a section from the Account menu selects that panel immediately. The wider
desktop dialog retains the shared fixed header and internally scrolling body.
Section content stays mounted while switching to preserve unsaved form input.
Log out remains separate from the section controls.

Password fields are collapsed behind the Password disclosure on both layouts.
When opened, the three fields form a bounded single column with semantic input
surfaces and borders. Other devices and account deletion remain separate divided
sections. Authentication endpoints, validation, and confirmation flows are
unchanged; opening or switching panels never submits a security action.

The account dialog uses a viewport-capped stable height so expanding mobile
sections keeps the title/close control anchored. Disclosures animate intrinsic
height and opacity over 200ms, with reduced-motion opting out; collapsed controls
are hidden from focus. Pointer clicks do not retain a focus outline, while
keyboard focus stays visible. Shared Log out text/icons use the danger token.

### Separate desktop planning pages

Desktop Personal and Group sidebars expose Budget and Goals as separate entries,
with independent active states and their existing page routes. Desktop pages no
longer show the combined Budget/Goals switch. Mobile retains the shared Budget &
goals navigation slot and its inner switch. Planning data and permissions remain
unchanged across the responsive layouts.

### Accounts

The Personal sidebar shows **Accounts** after Transactions, only to people with
[bank sync](bank-sync.md#accounts-page) or with a bank left to disconnect. Phones open it from
Settings → Banks. It is not a bottom tab and highlights none. Groups have no accounts:
switching to a group from Accounts opens that group's Home.

The Personal monthly budget summary uses a shared mobile/desktop heading: the
Monthly budget label occupies the top row; the pencil aligns with the top edge
of the heading block, and the amount sits on its own row below, inside the card. A
two-column CSS Grid lets the pencil span both rows, preserving its 44px target
without increasing the label-to-amount spacing. Desktop no longer renders that pencil below the summary. The
44px action opens the existing budget editor without changing budget values.

Budget creation controls share `BudgetAddAction`: a visible primary-soft surface,
primary border/text, a single Plus icon and a 44px minimum target. This secondary
style preserves Save as the strongest action across all appearances and modes.
Inside Edit budget the same actions are compact text buttons in each section
heading, so they do not push the amounts apart (see
[Budget tracking](budget-tracking.md#editing)). Mobile Budget also offers Add expense category
directly below expense categories and Add income source below the Income list;
these open the existing forms. Desktop's Budget toolbar uses the same treatment.

Expenses/Income switching reserves the visible panel space before replacing a
long list with shorter content, preventing browser scroll clamping from moving
the tab controls. The shared hook measures the actual desktop scroll container
or mobile viewport; it does not reserve the entire expense list's height. Only
incoming content fades for 140ms, with reduced-motion disabling the animation.

Desktop Personal and Group navigation follows Overview, Transactions, Budget,
Trends, Goals, Import / Export, Settings. Mobile navigation slots are unchanged.

## Settings sections

Ledger Settings now uses a desktop section rail and a mobile index, with focused
Categories, Rules and ledger-specific workspaces. Account owns Notifications,
Appearance/device highlighting and Log out. This supersedes earlier descriptions
of one stacked settings page or duplicate notification/logout controls. See
[settings layout](settings-layout.md) for destinations, drafts and deep links.

## Mobile history and scroll ownership

Mobile tabs retain their existing destinations, with one page scroller and a
stable sibling tab bar in each ledger. Same-URL dialog/transient layers support
system Back; transaction editors retain the originating tab. Mobile Settings
panels push hash destinations so Back returns to the index. See
[mobile PWA experience](mobile-pwa-experience.md) for restoration rules, reduced
motion, keyboard behavior and actual device limitations.

## Mobile tab identity

Mobile Personal and Group tabs share one page title, a bounded ledger switcher,
and a 44px account avatar. Budget, Goals, Trends and Settings use their own page
names and keep their existing month/report tools below the identity. A long
group name wraps below the page title without widening the switcher or moving
the avatar off the title row.
Detail and editor navigation continues to use its own back and title controls.

The [Overview dashboard redesign](overview-dashboard.md) supersedes the earlier
Home greeting: mobile Overview now uses its compact title, space badge and avatar.
Its full spending analysis remains available through Trends; Overview shows a
preview. Personal calendar View all supplies explicit bounds for the displayed
month, clearing unrelated filters without changing Trends state.

Vibrant desktop active navigation labels and icons use the high-contrast
`--rail-ink` across both ledgers and modes.
