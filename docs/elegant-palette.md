# Elegant artwork palette

Elegant uses the supplied abstract painting as its color reference: warm ivory,
forest green, muted olive and ochre. This palette is preserved from the former artwork-based Cozy theme. Cozy now
restores the earlier Together-inspired sage/apricot palette and Warm Apricot /
Stone dark palette. Both ledgers use the same theme, and
groups use a pale sage rail and header ([tokens](design-system.md#group-ledger-tokens));
Vibrant uses its separate Ink Navy palette in both ledgers.

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | Ivory `#f4f0e4` | Forest charcoal `#191f1c` |
| Card | Warm white `#fcf9ef` | Elevated charcoal `#252d28` |
| Navigation (Personal) | Forest `#345448` | Deep forest `#203a30` |
| Navigation (groups) | Pale sage `#dfe4d2` | Grey-green `#3a453c` |
| Actions (both spaces) | Forest `#345448`, ivory text | Pale sage `#b8cba9`, `#1c2921` text |

Forest supplies readable body ink in light mode; warm ivory supplies it in dark
mode. Panels are pale green, olive, linen and gold tints in light mode, with
muted companions in dark mode. The legacy `panel-peach`/`panel-rose` variable
names now resolve to olive/linen tints to preserve component roles without
renaming every consumer. Gold is an accent rather than a full-page wash.

Tokens live in `src/app/globals.css`; `src/app/cozy-workspaces.css` maps them to
existing surfaces. Both ledgers and viewport sizes share the same palette.
Phone record striping and quiet cards use mixtures of these tokens;
there are no separate phone primary colors. Greetings use readable primary ink,
rather than a pale action fill. Navigation owns local ink and selection tokens
so the forest rail uses cream/gold and the pale group rail uses forest ink (cream in dark mode). Ivory
controls nested inside a rail restore page ink, including the context switch,
account menu and collapse control.

Appearance switching preserves layouts, dimensions, fonts, rounded corners,
content density and behavior. Financial status hues remain semantic and
user-selected category colors remain data. Select Elegant in Appearance to use this palette. Its browser preference is
`sprout-visual-theme=elegant`; existing `cozy` preferences select restored Cozy.

## Calendar navigation

Elegant calendar navigation now uses an artwork-inspired ochre (`--calendar-accent`,
`#c99a45`) with dedicated forest ink (`--calendar-accent-ink`, `#263f35`). The
selected date circle uses this yellow; the month strip, navigation arrows and
selected day's background use a subtle 14% ochre/card mixture (24% on hover).
Active calendar segments retain forest/ivory in light mode and sage/dark ink in dark mode.
The pair is shared in light/dark mode, Personal/Group and mobile/desktop.
Transaction filters and other segmented controls retain primary/on-primary
colors. Vibrant, geometry and calendar behavior are unchanged. Focus outlines
remain visible and hover uses a quieter mixture of ochre and card.

## Mobile navigation selection

The active bottom tab is a soft `--primary-soft` capsule with `--primary-ink`
icon and label, the shared treatment in every palette (see
[mobile navigation](mobile-bottom-navigation.md)): sage-ivory with forest ink in
light mode, `#303b33` with pale sage ink in dark mode. This replaces the former
forest capsule with gold rail-accent ink. The desktop rail keeps forest and gold.

## Charts and trends

Elegant charts use forest, olive, sage, ochre and linen series tokens, with lighter
companions in dark mode. The shared chart brand follows primary. Category rings
and their legend use the same `categoryChartColor` helper: six legacy built-in
hex accents resolve through `--chart-category-1` … `--chart-category-6`. Saved
values remain unchanged; Vibrant resolves the same slots from its own primary,
income, warning and muted tokens.
Other custom colors remain intact. A custom selection exactly matching a legacy
hex is indistinguishable from a built-in default and receives its theme mapping.
Payer series use theme slots independently of category order. Existing trend bars,
comparison lines and cash-flow income/expense semantics retain theme tokens.
All mappings apply to both ledgers and responsive shells, with no migration.
Spending-insight report month controls share the calendar's subtle ochre treatment.

### Desktop Transactions surfaces

The desktop Personal Transactions workspace uses ivory card surfaces for the
category rail, table header and rows. The totals footer uses the existing soft
gold panel token to highlight the visible total, with its dark-mode equivalent. Thin themed borders replace large
coloured fills and alternating stripes. Inactive type filters share one neutral
style; the active filter and Add transaction retain forest emphasis. Selected
categories and hovered/selected rows use the soft selection token. The sidebar
retains its forest and gold palette. All colours resolve through existing tokens
in light and dark mode; other themes and mobile surfaces are unchanged.

Desktop inline search sizes to its content instead of stretching vertically,
keeping the table directly below the filters across themes.

### Other desktop pages

Overview, Budget & Goals, Trends, Settings and other desktop workspaces use
neutral card surfaces instead of assigning different large fills to each panel.
Unselected record rows use neutral surfaces with subtle dividers and a soft
hover. Selection, financial status, charts, forest navigation and gold accents
retain their semantic colors. Row hover uses the shared
`var(--row-hover, var(--muted-bg))` and selection `var(--selection-fill, var(--primary-soft))`,
the same tokens as every other palette. These rules apply to both ledgers and use the same
light/dark theme tokens; Transactions keeps its separate gold totals footer.

### Desktop ledger switcher

The [ledger switcher](account-and-ledger-navigation.md#ledger-switcher) uses
the rail's lighter surface and rail ink. Its portaled options use the page
card palette. The same roles provide the dark-mode colors.

Desktop Overview calendar controls use neutral card surfaces and a soft forest
selection, with the selected date in the theme's primary/on-primary colors.
Mobile calendar styling and report date controls retain their existing accents.
The shared calendar no longer repeats Add record; the persistent record action
remains available in both ledgers.

## Refined dark-mode hierarchy

Elegant dark mode uses a neutral forest-charcoal canvas (`#191F1C`), elevated
cards (`#252D28`), secondary/selected surfaces (`#303B33`) and hairline borders
(`#3A453E`). Primary text is warm ivory (`#F2F0E8`), and muted text is slate sage
(`#B4BDB3`). Large dashboard, planning and report panels remain neutral on both
mobile and desktop, in Personal and Groups. Record rows use neutral cards and
dividers, with soft selected/hover states. User-defined category colors and
financial status colors remain independent.

The sidebar stays forest (`#203A30`), with lighter forest active/hover fills,
muted inactive labels and gold (`#D8B875`) selected navigation details and focus
indicators. Primary actions use pale sage (`#B8CBA9`) with dark ink (`#1C2921`);
hover/pressed fills are `#CAD8BE` / `#A6BB94`. Existing disabled opacity and
interaction guards remain in place. Essential form boundaries use a stronger
neutral `#87988A` edge (`--control-border`, which also outlines empty checkboxes),
while decorative card borders remain subtle. Secondary actions use quiet card/forest
surfaces instead of gold.

Calendar ochre remains in dark mode across both viewport sizes: selected tiles
have a gold boundary and the current day has a separate ring around its date
number. This supersedes the older desktop-only forest selection above for dark
mode. Chart series retain distinct sage, olive, ochre and slate colors.

Root tokens in `globals.css` cover portaled menus, forms, dialogs and tooltips.
`elegant-dark.css` loads after the shared Cozy/Elegant and desktop rules to
resolve surface and navigation overrides, all scoped to
`:root.dark[data-visual-theme="elegant"]`. Light Elegant, Cozy, Vibrant, layout,
typography and appearance persistence are unchanged.
