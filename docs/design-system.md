# Sprout — Design System

Overview follows the [shared snapshot dashboard](overview-dashboard.md): the budget
first, independent calendar/recent cards, frequent merchants, and a short category
preview linking to Trends. This supersedes earlier calendar-first
ordering and large ring/full-analysis Overview compositions across both ledgers.
On desktop Frequent spots sits beside the budget; independent columns below stack
Calendar/Where it went on the left and Recent transactions on the right, preserving the single-column mobile
DOM order and one shared calendar controller.

Overview's [calendar spending labels](calendar-spending.md) use 14px dates,
12px semibold amounts, exact-first responsive currency labels and restrained
period-relative intensity. Selected/focus states retain their semantic priority.

Trends is [one shared page](trends-reports.md) in both ledgers: a total with its
comparison, one chart, three supporting figures and one breakdown list. Optional
choices live behind Filters rather than in a second report.

Mobile bottom tabs below 1024px use the [floating navigation pill](mobile-bottom-navigation.md).
It shows icons without visible labels; every tab keeps an accessible name and a
44px target, and the active one a soft tinted capsule. Its measured height
reserves clearance for floating actions and pagination.

Transactions category filters use the [shared rail and mobile sheet](transactions-category-rail.md):
fixed search/reset controls, a bounded quiet hierarchy, whole-row expansion and
immediate exact-category selection on desktop. Mobile uses the main Filters
dialog with an explicitly scrollable category list and continuation button.
Entry-form pickers keep their existing layout.

Mobile Transactions uses the [compact ledger layout](mobile-transactions.md):
single-row account/page identity, shared type/search controls, divided totals,
compact record rows and a shared floating bottom navigation. These
layout overrides stop at the existing 1024px `lg` boundary and use the active
theme's semantic tokens.

Checkbox indicators retain an explicit muted-ink border even in palettes
with transparent card edges. Decorative icon-holder resets exclude the
`checkbox-indicator` class so the empty surface, checked fill and focus ring
remain visible across all three themes and both modes. The native input remains
the source of accessible state and keyboard interaction.

Current Vibrant colors follow [Ink Navy](vibrant-palette.md), superseding
legacy terracotta/Sky Blue/Indigo references below. Cozy and Elegant are unchanged.

Current Cozy colors follow the [artwork palette](cozy-palette.md). It supersedes
all older sage/apricot, peach and Warm Apricot / Stone color references below;
existing geometry and behavior remain unchanged. Personal and Groups share the
same selected palette; [context labels](context-color-balance.md) identify the
active space instead of changing its colors.

The **Sprout** design language is a **shadcn-hybrid** system (from the "Overview
Revised" claude.ai/design handoff): clean neutral surfaces, hairline borders, a
warm terracotta accent, restrained type, and full **light + dark** mode.

Tokens are CSS variables defined in
[`../src/app/globals.css`](../src/app/globals.css) and surfaced as semantic
Tailwind classes in [`../tailwind.config.ts`](../tailwind.config.ts). **Never**
hard-code hex in components — use the semantic classes. The sole exception is a
category's own dynamic accent color, passed through `style`.

## Primary action color contract

Primary CTAs (Save, Add transaction, Invite member, Install and primary dialog
confirmations) use `bg-primary` with `text-onprimary` (`--primary`/`--add-fg`).
This contract is identical in Personal/Groups, mobile/web/PWA, all appearances
and light/dark mode. Theme overrides must not substitute an independent CTA
palette. Hover lays a light wash of the card colour over primary
([`hover.css`](../src/app/hover.css)), so it shows even where primary is close
to the text colour. Pressed states derive from primary; disabled states retain
the primary role. Secondary/destructive controls, selection and chart accents
remain separate roles. Floating record actions use the same primary tokens.

## 1) Color tokens

Every token is a CSS variable, so **dark mode comes for free** — the same class
resolves to the light value under `:root` and the dark value under `.dark`.
Never fork styles by theme.

| Token (class)        | Light                                | Dark                                 | Use                                   |
| -------------------- | ------------------------------------ | ------------------------------------ | ------------------------------------- |
| `bg-bg`              | `#faf8f5`                            | `#0f0f11`                            | App canvas (= nav rail + header)      |
| `bg-card`            | `#ffffff`                            | `#141416`                            | Elevated card surface                 |
| `bg-sidebar`         | `#a4bdad` Personal / `#d3ab7f` Group | `#0e1612` Personal / `#17130f` Group | Deeper context-tinted navigation rail |
| `bg-header`          | translucent sidebar surface          | translucent sidebar surface          | Sticky app/marketing headers          |
| `bg-track`           | `#f4f4f5`                            | `#27272a`                            | Muted fills / progress track          |
| `border-edge`        | `#e4e4e7`                            | `#27272a`                            | Hairline borders                      |
| `border-soft-border` | `#f0d4c7`                            | `#3a2519`                            | Primary-tinted borders (banners)      |
| `text-ink`           | `#18181b`                            | `#fafafa`                            | Primary text                          |
| `text-muted`         | `#71717a`                            | `#a1a1aa`                            | Secondary text                        |
| `text-subtle`        | `#a1a1aa`                            | `#71717a`                            | Tertiary / hints                      |
| `bg/text-primary`    | `#d9714e`                            | `#c97553`                            | Brand terracotta / actions            |
| `text-primary-dark`  | `#c25b3a`                            | `#b86544`                            | Pressed / over-budget                 |
| `bg-primary-soft`    | `#fbeee8`                            | `#2a1a12`                            | Primary tint (active nav, banners)    |
| `text-onprimary`     | `#ffffff`                            | `#fff7f2`                            | Text/icon **on** a primary fill       |
| `text-green`         | `#5f8a52`                            | `#7fae6a`                            | Income / positive                     |
| `text/bg-warning`    | semantic                             | semantic                             | Approaching a budget limit            |
| `text/bg-danger`     | semantic                             | semantic                             | Over budget / destructive status      |

Semantic pairing: **green = income/positive, primary = brand/actions,
primary-dark = over-budget/destructive text, onprimary = anything sitting on a
terracotta surface. Don't mix meanings.

Category accents (`clay`, `gold`, `peach`) remain as static fallback classes,
but a category's real color is per-row data passed via `style`.

## 2) Dark mode

- Class-based: `darkMode: "class"` in Tailwind; the `.dark` class lives on
  `<html>`. `color-scheme` is set per theme (`:root` light, `.dark` dark) so
  native controls (select popups, scrollbars) follow it too.
- The store holds `themePref` (`"system"` | `"light"` | `"dark"`) and the
  resolved `theme`; `savePreferences` (in
  [`../src/state/preferences.ts`](../src/state/preferences.ts)) saves the choice to the account and to
  `localStorage` under `sprout-theme` — **"system" is the default and removes the
  key**, so the app keeps following the device's `prefers-color-scheme` live
  (a `matchMedia` listener re-resolves on OS change while on "system").
- A tiny no-FOUC script in [`../src/app/root-document.tsx`](../src/app/root-document.tsx)
  applies `.dark` **before hydration** (stored `dark`, or no/`system` key +
  OS is dark), so there's no light-mode flash. `StoreProvider` reconciles on mount.
- The user picks **System / Light / Dark** from **Settings → Appearance** (web
  and mobile).

### Visual themes

Settings also offers **Vibrant / Cozy / Elegant / [Mono](mono-palette.md)**, independently of System / Light / Dark.
Vibrant preserves the palette above; Cozy overrides the same semantic variables
with cream surfaces, sage navigation, and soft green accents. `text-primary` uses
`--primary-ink` and `border-primary` uses `--primary-outline`; both match primary
in Vibrant and provide darker contrast for Cozy's light sage fill. Entity symbols
use a shared presentation component, retaining emoji data while rendering Lucide
icons in Cozy. See [appearance.md](appearance.md) for persistence and fallbacks.

### State and context tokens

Some roles exist only in the palettes that need a distinct value. Components
read them with a fallback **where they are used**, so any component can use
them without checking the theme:

| Token                                         | Defined by                                                  | Consume as                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `--focus-ring`                                | none yet                                                    | `var(--focus-ring, var(--primary-outline))` for every focus outline, focus box-shadow and Tailwind `outline-primary` / `ring-primary` |
| `--control-border`                            | Elegant Dark `#87988a`                                      | `var(--control-border, var(--muted))`: empty checkbox and input edges (`border-control`)                                              |
| `--secondary-muted`                           | Vibrant `#596476` / `#b6c3d1`                               | `var(--secondary-muted, var(--muted))`: muted text on selected rows                                                                   |
| `--selection-fill`                            | Vibrant `#dfe6ef` / `#35455b`                               | `var(--selection-fill, var(--primary-soft))`: selected record rows                                                                    |
| `--row-hover`                                 | Vibrant `#f3f5f8` / `#242f3e`; Cozy light Group (see below) | `var(--row-hover, var(--muted-bg))`: hovered record rows                                                                              |
| `--rail-accent`                               | Cozy, Elegant                                               | Vibrant reads `var(--rail-accent, var(--rail-ink))` for rail selection                                                                |
| `--calendar-accent` / `--calendar-accent-ink` | Elegant                                                     | `var(--calendar-accent, var(--primary))` / `var(--calendar-accent-ink, var(--add-fg))`                                                |

Record-row hover and selection live once in `controls.css`, keyed on
`[data-ledger-context] .record-list > .record-row`, with no palette-specific
selectors. Vibrant keeps only its separators and selected leading edge. The
selected-row muted ink is set on `.text-muted` itself, not by remapping
`--muted`: `--muted: var(--secondary-muted, var(--muted))` refers to itself and
would make the colour invalid.

**Never alias at plain `:root`.** `--x: var(--y)` declared at `:root` resolves
once there, so the scoped overrides inside `.bg-sidebar`, `.group-sidebar` and
`[data-ledger-context]` never reach it. Use a fallback where the token is
consumed, or set the token in the theme selector that defines its base (as the
`--panel-*: var(--card)` aliases in `vibrant-theme.css` do).

The context panels `--panel-sage`, `--panel-mint`, `--panel-peach`,
`--panel-butter`, `--panel-sky`, `--panel-lemon` and `--panel-rose` exist in
every palette. Vibrant sets all seven to `var(--card)` in both modes, so any
component can use them without checking the theme.

### Group ledger tokens

Every palette has Group colours. Cozy recolours the whole ledger; Elegant and Vibrant
tint only the rail and page header (see below). Cozy's live as `--group-*`
literals in `cozy-palette.css`, and the `[data-ledger-context="group"]` rules map
the shared roles from them instead of repeating hex values:

| Token                  | Cozy light      | Cozy dark | Maps to                                                        |
| ---------------------- | --------------- | --------- | -------------------------------------------------------------- |
| `--group-sidebar`      | `#e8b48c`       | `#474640` | `--sidebar`                                                    |
| `--group-card`         | (Personal card) | `#474640` | `--card` (dark only); panel mixes                              |
| `--group-fg`           | `#704315`       | `#f3ecde` | `--fg`; light `--sidebar-muted`, `--primary-dark`              |
| `--group-muted`        | `#91633e`       | `#d0cbbf` | `--muted`, `--subtle`, `--panel-muted`; dark `--sidebar-muted` |
| `--group-primary`      | `#e8b48c`       | `#efcc97` | `--primary`; dark `--primary-dark`, panel mixes                |
| `--group-primary-ink`  | `#925721`       | `#efcc97` | `--primary-ink`, `--primary-outline`, `--rail-accent`          |
| `--group-primary-soft` | `#f3dac7`       | `#70634c` | `--primary-soft`                                               |
| `--group-add-fg`       | `#704315`       | `#33312d` | `--add-fg`                                                     |
| `--group-muted-bg`     | `#f5dfbd`       | `#57564f` | `--muted-bg`, `--rail-hover`                                   |
| `--group-rail-ink`     | `#704315`       | `#f3ecde` | `--rail-ink`                                                   |
| `--group-rail-soft`    | `#f3dac7`       | `#70634c` | `--rail-soft`                                                  |

These replace the former `--sidebar-group` and `--rail-group-*` variables and
render exactly as the old literals did. The mapping
stays inside Cozy selectors: a generic `--fg: var(--group-fg, var(--fg))` would
refer to itself and be invalid. Cozy light Group also sets `--row-hover` to 40%
`--group-muted-bg` on the card, because the full butter fill leaves muted row
text at 3.99:1.

Elegant and Vibrant define theirs in `src/app/group-tint.css`:

| Token                   | Elegant light | Elegant dark | Vibrant light | Vibrant dark |
| ----------------------- | ------------- | ------------ | ------------- | ------------ |
| `--group-header`        | `#eae9da`     | `#272e29`    | `#edf1f6`     | `#1b2431`    |
| `--group-sidebar`       | `#dfe4d2`     | `#3a453c`    | `#e3e9f1`     | `#2c384a`    |
| `--group-sidebar-muted` | `#4a5645`     | `#d6dcd4`    | `#4f5a6c`     | `#cdd7e4`    |
| `--group-rail-ink`      | `#2e4236`     | `#f2f0e8`    | `#252b36`     | `#f4f6fa`    |
| `--group-rail-accent`   | `#263f35`     | `#f2f0e8`    | `#1f2a44`     | `#f4f6fa`    |
| `--group-rail-soft`     | `#c9d3bb`     | `#505d52`    | `#cdd8e6`     | `#425169`    |
| `--group-rail-hover`    | `#d4dbc5`     | `#455147`    | `#d8e1ec`     | `#36445a`    |

The rail tokens replace the matching rail roles inside `[data-ledger-context="group"]`.
Personal keeps the deep rail and a group gets a pale one from the same family, so no
new hue competes with the theme's buttons. `--group-header` fills the desktop page
header. Phones have no rail, so their header takes `--group-sidebar` and the switcher
pill `--group-rail-soft`. Cards, primary actions, charts and income/expense colours keep
the theme's own values, so an action or amount looks the same in both ledgers.
`group-tint.test.ts` checks every rail and header text pair for 4.5:1.

## 3) Typography

- **One typeface: Geist**, wired via `next/font` in `root-document.tsx` as
  `--font-geist`. Both `font-display` and `font-sans` resolve to it.
- Weights are **restrained** (the biggest shift from the old playful look):
  titles `font-bold` (700), labels `font-semibold` (600) / `font-medium` (500).
  **Avoid `font-extrabold`.** `StatCard`, `RecurringRow`, `EmptyState` and
  `GoalCard` follow this: names and titles are bold or semibold, amounts bold,
  secondary lines semibold.
- Rough scale: page title (desktop) `text-[26px]`, mobile screen title
  `text-[20px]`, stat value `text-[26px]`, card title `text-[13.5px]`–`14px`,
  body `text-[13px]`, meta `text-[11px]`, uppercase labels `text-[10.5px]`.
  Numbers use `tabular-nums`.

### Shared form typography

`src/app/typography.css` owns the cross-theme body (14px), label (12px), metadata
(12px) and control roles. Controls use 14px on fine-pointer devices and 16px when
`any-pointer: coarse` is available, preserving touch-safe input sizing without
making every narrow desktop viewport look like a touch form. Reuse `text-control`,
`text-body`, `text-label` and `text-meta`. Placeholders inherit the complete input
font; muted colour is their only distinction. Inputs, textareas, native selects
and custom select triggers consume the same control role, regardless of local
legacy sizing utilities. Header and money-display hierarchies remain deliberate
exceptions. Browser zoom and text-size preferences remain enabled.

The recurring large search placeholder came from `text-[16px] lg:text-[13px]`
in the shared SearchDialog: its breakpoint enlarged both placeholder and entered
text while nearby labels retained 12–13px sizes. That local size split is removed;
new control sizes must be changed centrally. Actual touch devices retain a 16px
floor, so their editable text can intentionally be larger than supporting metadata.

## 4) Surfaces & shape

- **One canvas, elevated cards.** The app canvas (`bg-bg`) shares the warm tint
  of the header (`bg-header`). The nav rail (`bg-sidebar`) has a separate
  context tint: green for Personal and orange for Group. Content then sits on **elevated
  `bg-card` panels** (white in light, a step lighter than the canvas in dark)
  that lift off it. The app header is `absolute` over the scroll area so content
  scrolls behind its translucent `bg-header` (frosted glass), matching marketing.
- Cards combine a **hairline border with the elevated fill**:
  `rounded-[14px] border border-edge bg-card` (desktop) / `rounded-[10px] border
border-edge bg-card` (mobile). The border defines the edge; `bg-card` gives the
  lift against the tinted canvas. Radius tokens: `rounded-card` (14px),
  `rounded-tile` (12px), `rounded-pill` (10px), `rounded-window` (16px),
  `rounded-full` (pills). In the Transactions workspace only the table sits in a
  card (beside the category rail); the search bar and the type-filter pills sit
  bare on the canvas above it as individual elevated `bg-card` surfaces — a
  bordered search bar and bordered pills, not a shared container.
- **Nested tiles** inside a card (e.g. the Settings account/coming-soon tiles,
  the WhatsApp connected row) use a muted `bg-track` **inset** instead of
  `bg-card`, so a card-on-card reads as one recessed level down rather than two
  competing surfaces.
- The primary / "safe to spend" tile is filled `bg-primary text-onprimary`.
- Filter chips: `rounded-full`, active `bg-primary text-onprimary`, inactive
  `border border-edge text-muted`.
- Compound input containers use `focus-within:border-primary` with a one-pixel
  primary ring so keyboard and pointer focus produces a clear terracotta
  outline around the complete control.
- Inline category selects use the plain `border-edge` token in both themes;
  avoid opacity modifiers on CSS-variable colors because an invalid computed
  border can fall back to a harsh high-contrast native outline in dark mode.
- Segmented controls use `bg-primary text-onprimary` for the selected option and
  neutral muted text for inactive options, including nested report breakdowns.
- The compact `Excluded` transaction-status pill uses a transparent surface,
  `border-primary`, and `text-primary-dark` so the important budget exclusion is
  visible without reading like an active filter.
- **Modal backdrops are shared.** Use the global `modal-backdrop` class for
  every modal or confirmation overlay. It derives its color from `--bg` and
  takes opacity and blur from `--modal-backdrop-opacity` and
  `--modal-backdrop-blur`, keeping desktop and mobile dialogs equally legible
  in both themes. Do not introduce per-dialog backdrop opacity or blur values.
- **Standard modal headers** keep the title, optional subtitle, and 44px close
  button in a fixed row above the scrolling body. Use a theme-aware header
  surface and a hairline divider so both remain visible when the body scrolls.
  Long forms pass their primary action as the modal's `footer`, which stays below
  the scrolling body with the same divider.
  Confirmation prompts use explicit Cancel and Confirm actions.

## 5) Icons

- Stroked [`lucide-react`](https://lucide.dev) icons for navigation and UI
  chrome — size 14–18, `strokeWidth={2}`. Sidebar/tab nav, search, chevrons,
  sort glyphs, empty-state tiles, etc.
- The selected page's navigation icon is **solid**, in both desktop sidebars and the
  phone bar. `navIcon` in `src/components/shared/nav-icons.ts` picks the version.
- Icons people choose (categories, income sources, goals, businesses) are stored as emoji.
  Render them through `EntitySymbol`, which draws a line icon for people who prefer those. Sprout's own fixed marks stay line icons, through
  `LineSymbol`. See [Emoji and line icons](#emoji-and-line-icons).
- Choose any emoji with `EmojiPickerButton`. See [emoji-picker.md](emoji-picker.md).

## 6) Layout — two surfaces, one system

- **Desktop (`lg+`):** a persistent `bg-sidebar` left rail (lucide nav + user
  footer) beside a scrolling multi-column content area. It can collapse to an
  icon rail with a header control; each icon retains an accessible name and
  hover title, and the user can expand it again. The setting is stored locally
  (`sprout-sidebar-collapsed`) rather than in account data. Desktop Transactions can
  borrow its room for a second panel, without changing that setting
  ([details](desktop-transaction-density.md#panels)). Transaction creation
  is available in every desktop page header before the time control, through
  the shared QuickAddButton; mobile primary headers use its compact form.
  Rendered by [`../src/components/web/WebApp.tsx`](../src/components/web/WebApp.tsx).
  The app shell owns a persistent page header (title + month pill/stepper) with
  the same fixed-shell behavior as the side rail; each view renders its **body
  only** in the independently scrolling content pane below it. Keep the shell
  constrained to the dynamic viewport so view content cannot create
  document-level overflow. Transactions keeps its controls and result summary
  visible while only the rows scroll; other desktop views scroll within the
  main content pane. The 64px app header shares the marketing header's
  `bg-header backdrop-blur` treatment and hairline bottom separator, while its
  translucent color is based on the sidebar surface in both themes. Each view
  supplies its own top spacing, so do not stack extra vertical header padding
  with a view margin.
  Every top-level desktop view fills the shell's content width; do not add
  per-view `max-w-*` caps. Readability limits belong on inner text blocks, not
  the tab layout itself.
- **Month controls:** every header month context renders through the shared
  [`MonthSelector`](../src/components/shared/MonthSelector.tsx) shell. The
  global `MonthStepper`, Trends' period stepper, and read-only month
  context may own different behavior, but must not fork the visual treatment.
  The month selector uses one rounded card, a quiet border, a bold centered
  label, and muted arrows with 44px hit targets. A fixed label slot keeps the
  arrows from shifting across months. Narrow layouts abbreviate the label.
- **Mobile (`<lg`):** a centered `max-w-app` column with a floating four-tab
  bar (Home, Transactions, Trends, Budget). The avatar menu holds Settings,
  Appearance and Sign out. Touch targets ≥ 44px. Rendered by
  [`../src/components/mobile/MobileApp.tsx`](../src/components/mobile/MobileApp.tsx).
- **Auth screens:** login/signup render as a centered rounded card with a clear
  title, short supporting copy, form fields using 16px mobile-safe input text,
  icon-only password visibility toggles, and a single primary submit button. The
  onboarding budget step should persist the user's monthly budget, not just hold
  it locally. On mobile, wrap the flow in a safe-area-aware `100svh` shell and
  keep the card narrow enough to stay readable on iPhone-sized screens. Keep
  the shared auth layout simple and form-driven so Enter submits naturally.
- **Mobile header:** Home / Transactions / Categories / Bills use a sticky
  top shell header so the section title and primary action stay visible while the
  content scrolls; Primary screens share a compact
  "Add transaction" action in the header. On headered primary screens, keep the
  content's own top padding restrained so the header provides most of the
  breathing room instead of stacking a second large gap underneath it.
- **Settings:** show the current monthly budget as an editable row in the
  account/preferences area so users can update it after signup on both mobile
  and web. On desktop, Preferences and Coming soon share one responsive
  two-column row beneath the account and connected-apps row: Coming soon stays
  in the left column under Profile, while Preferences occupies the right.
- **Empty states:** expose one primary CTA. For example, empty Goals uses the
  centered `Create a goal` action and hides the usual top-right `New goal`
  button until at least one goal exists.
- **Mobile add flow:** the transaction composer is a full-height screen with a
  pinned save bar, an amount-led header card, a small "Tap digits below to edit"
  hint, a horizontally scrollable category rail, and a calculator-like keypad.
  Keep the save action visible without scrolling and render it as a sticky,
  elevated primary button so it reads as the obvious commit action above the tab
  bar. Use one consistent vertical rhythm through the compact/mobile form stack;
  don't mix shell padding and per-field margins in a way that makes the first
  gap larger than the rest.
- **Mobile transaction selection:** keep bulk controls in a stacked panel rather
  than compressing them into one toolbar. The selection header, contextual
  expense-category and income-source rows, and destructive actions each get
  their own line; all taps remain at least 44px and list content clears the
  pinned bottom actions.
- **Desktop transaction selection:** use one compact, wrapping action bar.
  Category and income-source menus apply their selected value immediately, then
  place exclusion, deletion, and clear controls alongside them. The category
  rail and transaction table must remain in a constrained shared grid row so
  selection actions cannot collapse the scrollable list or leave empty canvas
  below it. Keep the bar sticky while table rows scroll. Its count uses full
  singular/plural wording; only expense-only selections offer category changes,
  only income-only selections offer source changes, and mixed selections offer
  neither. Clear selection stays right-aligned with an X icon, accessible name,
  and tooltip. Successful assignment toasts include Undo; failures retain the
  selection and surface an error toast.
- **Action feedback:** updates and deletions display one shared, dismissible
  toast only after the API request succeeds; failures use the same toast surface
  with an error icon. Layout and timing are in [Toast feedback](#toast-feedback). Reuse
  [`ToastProvider`](../src/components/ui/Toast.tsx) rather than adding local
  success banners for an action that should be acknowledged transiently.
- **Import upload step (desktop + mobile):** one source card with a
  **CSV file | Receipt photo** switch
  ([`ImportSourceCard`](../src/components/shared/ImportSourceCard.tsx)). Each
  source uses the shared dashed
  [`FileDropZone`](../src/components/shared/FileDropZone.tsx), which highlights
  (`border-primary bg-primary-soft`) while a file is dragged over; its primary
  action (Browse / Choose image) sits beside a secondary one (template download /
  Enter items manually). Don't repeat the import steps in a side panel — the
  stepper owns that. The only side panel is **Why Sprout**
  ([`ImportHighlights`](../src/components/shared/ImportHighlights.tsx)): one
  `bg-primary` hero card for the strongest differentiator (no double counting
  with WhatsApp/Siri captures, personal only), a 2×2 grid of
  `bg-primary-soft` icon tiles with bold headlines, and an "Also supported" chip
  row for table-stakes formats. The Export tab ends with the matching
  `ExportHighlights` strip. Keep every claim true to the code and phrased as
  what Sprout does — never as claims about named competitors.
- **Import/Export toggle and source switch:** use the same segments as the
  Trends Spending/Income toggle (`shape="rounded" size="compact"`, standard
  appearance) — page toggles stay consistent everywhere. On desktop the toggle it is portaled into the page
  header via [`HeaderActions`](../src/components/shared/HeaderActions.tsx) (the
  shell renders `HeaderActionsSlot` in place of the month selector); on mobile it
  stays full width under the screen title.

## 7) Empty states

Centered: a `w-14 h-14 rounded-[16px] bg-track` tile holding a lucide icon
(`text-muted`), a `text-[15px] font-semibold` title, a `text-[12px] text-muted`
subtext, and a `bg-primary text-onprimary rounded-[10px]` action button.

## 8) Money

Money is always integer **cents** end-to-end. Only `formatMoney()` in
[`../src/lib/format.ts`](../src/lib/format.ts) converts to display strings. Never
do `amount / 100` in a component.

## Group context

Personal and Groups share the app-wide `ContextSwitch` ledger menu. The responsive group
shell has a desktop sidebar and mobile bottom tabs, using the same header,
MonthSelector, EntitySymbol, modal scrim and semantic tokens as personal views.
Vibrant/Cozy and light/dark apply automatically. Group fields and actions retain
44px touch targets. Group screens never introduce theme-specific component
branches or a separate font system. See [groups.md](groups.md).

## Cozy surface composition

Cozy follows Together's warm, playful palette: cream canvas, sage navigation,
and sage, mint, butter-yellow and peach section fills. Cards and separators use
transparent edge/soft-border tokens: sections are distinguished by color and
spacing, without visible hairlines. Primary focus outlines remain visible.
Desktop Overview assigns semantic surface roles to the budget hero, recent
transactions, frequent merchants and category panel. These roles resolve to
neutral cards in Vibrant and muted matching hues in dark Cozy; components do
not branch by theme. Geist, Sprout's responsive grid and restrained card shapes
remain shared. Mobile composition will be reviewed after the desktop design.

### Personal and Group color identity

Together is the color reference for Cozy: Personal navigation uses sage
`#a4b88d`; Group uses peach `#e8b48c`. GroupApp declares its ledger context on
its shell, which scopes the sidebar token without changing stored preferences
or leaking colors into Personal. Both contexts share Together's sage spending
(`#d4e2bf`), mint income (`#dce8d7`), butter (`#f1e5b0`) and peach surfaces.
Group summary tiles use these same surface roles. Dark mode preserves the
sage/personal and warm peach/group distinction with darker companion colors;
these are Sprout adaptations because the inspected Together reference is light.

### Vibrant context navigation

Vibrant keeps its neutral panels, hairline borders and terracotta actions while
using restrained ledger colors: Personal has a eucalyptus rail (`#e8efeb`),
Group a warm orange rail (`#f2e6dc`). Dark companions are `#19241f` and `#30231c`.
Every palette defines `--sidebar` for Personal. Cozy also defines
`--group-sidebar`, and its Group shell maps `--sidebar` from it (see
[Group ledger tokens](#group-ledger-tokens)); other palettes keep
one rail colour for both ledgers.
Switching contexts never changes the saved visual theme. Header and canvas
remain neutral in Vibrant. Cozy retains the brighter Together palette.

### Coordinated Vibrant rail ink

Vibrant navigation uses a complete context palette, rather than retaining
terracotta text on the green rail. Personal uses deep green logo, active labels
and icons, green-tinted secondary ink, and a sage selected fill. Group uses
warm brown/orange ink with sand selected fills. Each has light/dark companions.
The rail locally maps existing semantic ink, primary, soft-fill and hover tokens
to `--rail-*` variables. These overrides stay inside `.bg-sidebar`, leaving
content actions unchanged. Cozy continues using its Together reference palette.

### Approved Cozy dark: Warm Apricot / Stone

The user selected the first warm-dark proposal (暖杏石灰). Cozy dark now uses
mid-dark stone/green canvas `#2b3231`, neutral panels `#39433f`, mint spending
and income surfaces, and soft off-white text. Personal navigation is mint-green
`#3b594c`; Group navigation is warm stone `#474640`, with pale apricot brand
ink `#efcc97`, soft-white selected labels, and a muted golden selected fill
`#70634c`.
The rail scopes its own ink, hover and selection tokens, while content actions
stay mint. Warm secondary panels are neutral stone rather than reddish brown;
no black canvas, visible card borders, or pure-white text is introduced.
Light Cozy and both Vibrant modes retain their palettes. Cozy cards use the user-selected maximum preview radius of 24px in both color
modes; Vibrant retains its existing shapes.

Cozy card radius is controlled by `--card-radius` (24px); `rounded-card` and
legacy 14px cards / 16px hero surfaces share it. Inputs, buttons and navigation
retain their compact shapes. Vibrant defaults to a 14px semantic card radius.

## Ledger-dependent 65:35 color balance

Both themes now use green-dominant Personal content and orange-dominant Group
content. Major/minor surface roles and desktop overview grids enforce 65:35
colored-panel area. This supersedes the earlier neutral-only Vibrant overview
and fixed category/merchant panel mappings. Neutral form/table surfaces and
semantic financial colors retain their roles. See [context-color-balance.md](context-color-balance.md).

Cozy refinement: prefer interleaved sage/mint/blue-green, yellow and peach/rose
panels with varied row widths, following the Together screenshot. The 65:35
rule is a broad family balance for Cozy, not rigid columns or exact panel area.
Vibrant retains its stricter composition. See [context-color-balance.md](context-color-balance.md).

Cozy canvas refinement: light uses warm cream `#fbf7ef` with a matching
translucent header; dark uses warm neutral `#33312d` instead of green-grey.
Light apricot, mint, blue-green and yellow panels use cleaner pastel chroma,
closer to Together's reference, while sage navigation/hero remain anchored to
its green palette. Rose panels lean peach rather than pink. The warm canvas
and clear low-saturation fills replace the preceding grey-green impression;
Vibrant is unchanged.

## Vibrant harmonious context families

Vibrant uses the approved **Sky Blue Personal + Light Bright Orange Group**
full-page palettes on desktop and phones. Both include tinted near-white cards,
coordinated canvas/navigation, colored text/logo, controls, borders and dark-mode
companions. This supersedes earlier green/blue Personal and orange/yellow Group
palettes, the desktop-only scope, and the earlier reduced card brightness.
See [appearance.md](appearance.md#selected-vibrant-surface-hierarchy) for tokens.

Colors remain CSS variables in `globals.css`, scoped to `data-ledger-context`.
The mobile Personal shell and its outer canvas now declare that context too;
Group declares it on the outer canvas and responsive shell. Portaled selectors,
confirmations and release announcements already carry their ledger context.
Switching contexts therefore restores the correct palette without persisting
another preference. Cozy, financial status colors, user-defined category
accents, and marketing/auth surfaces keep their own semantics and colors.

The existing 65:35 Overview geometry stays; companion panels now vary lightness
within the context's blue or orange family. All other components consume the
same semantic classes and retain their existing shapes and behavior.

## Emoji and line icons

In every palette and layout, `EntitySymbol` shows the stored `emoji` of a category,
income source, goal or business as the device's own emoji, or 🏷️ when there is none. People can
choose line icons instead ([appearance.md](appearance.md#icons)). Where someone picks an emoji, and
on public pages, `EmojiSymbol` always shows the emoji.
Personal, groups and the rail's Account menu follow the same choice through `LedgerEmoji`.
Other navigation, buttons and Sprout's own marks (wordmark, loading, empty and help screens)
are Lucide line icons; `LineSymbol` draws the ones keyed by an emoji. Native selects show
text names; translated UI copy contains no decorative emoji. See
[appearance.md](appearance.md).

## Shared menus and ledger calendar

All value selectors use `Select`: Cozy presents Together-style circular icon
choices in a named grid; Vibrant presents compact bordered rows. Action menus
share the palette but retain action rows. Overview includes the shared everyday
calendar in both ledger contexts and responsive layouts. See
[menus-and-calendar.md](menus-and-calendar.md) for keyboard behavior, complete
calendar data, accounting, and theme treatments. Together remains read-only.

Dates use the shared `DatePicker`, never a native `<input type="date">`. It is a
themed popover on desktop and a bottom sheet on phones, filling the selected day
with `bg-primary text-onprimary` and ringing today. See
[menus-and-calendar.md#date-picker](menus-and-calendar.md#date-picker).

## Feature workspace refinement

Cozy feature panels now share Overview's interleaved surface roles. Icons across
the app are unframed, as [emoji or line icons](#emoji-and-line-icons); this supersedes
circular decorative icon holders, including selector symbol holders. Real
control selection/focus backgrounds remain. Charts use legible opaque color on
quieter card backgrounds. See [cozy-workspaces.md](cozy-workspaces.md).

## Shared structure across visual themes

Mobile and desktop content geometry follows [appearance parity](mobile-appearance-parity.md):
container dimensions, type sizes and spacing match across Cozy and Vibrant,
while each retains its existing corner radii and button shapes.

Cozy and Vibrant use the same calendar-first Home order, linked statistics and
payer/category filters, reporting-date picker, compact vertical menus and
single/multiple-group navigation. Layout/interaction changes do not branch by
visual theme. This supersedes the earlier Cozy-only calendar order.

Vibrant keeps its semantic neutral cards, hairline borders, restrained 14px card
radius and context accent colors. Cozy alone applies larger soft cards and
mint/peach tinted controls. The date picker and menus consume existing theme
tokens rather than adding pastel styling to Vibrant. Palette switching preserves
report filter state.

### Supporting progress colors

Progress fills mix their category/status token with the card surface (Cozy 66%, Vibrant 76% color). Budget meters turn amber from 75% and red only above 100%: a bill paid exactly to plan is not a warning in red. "Over" amounts use `.budget-over` (`--danger` deepened with ink, so small text stays readable on tinted cards). This reduces the visual contrast of long budget bars while keeping recognizable green, amber and terracotta hues. Goal fills use the theme's primary colour; a goal's saved colour is kept but not shown. Plot palettes are independent: do not fade entire charts or reduce data opacity to style a progress indicator. Shared `ProgressBar` and proportional bars in Trends/Cash flow use this finish on mobile and desktop.

The budget summary's **Spent this month** fill uses the positive green token rather than the pale primary button token, and `--danger` once overspent. This preserves a visible green fill on the Cozy yellow summary card; overspend remains explicit in the amount and “over” text. Desktop and mobile share the same choice.

### Group category accent controls

A category's accent colour does not tint its emoji. It colours the category's marks in
charts, and is edited with a colour swatch in the category editor, in both ledgers.

Group Transactions uses a wrapping sticky selection bar with an explicit count
and clear action. Bulk editors reuse the shared modal, semantic tokens and 44px
targets. The actions open as [`GroupBulkMenu`](../src/components/groups/GroupBulkMenu.tsx),
in a dialog on desktop and the Actions panel on phones: one labelled action per line
with an icon, and Delete last under a divider. Rows have no
outline because Cozy and light Elegant draw `border-edge` transparent.
Empty selection circles in Personal mobile rows use `border-control`, the same outline
as empty checkboxes, so they show in every appearance.

### Group category organization

The category organizer uses explicit root, subcategory and merge destination
boxes. Selected handles and hovered drop targets use primary-soft tokens; a
pointer-events-none drag label follows the pointer. The same destinations are
keyboard/tap buttons with 44px targets. A sticky action row offers undo and
Save/review, then a distinct final confirmation. Draft/review states share the
existing accessible group dialog rather than nesting focus traps.

### Desktop appearance parity

Cozy and Vibrant now share container dimensions, typography, spacing and desktop
component grids. This supersedes the Cozy-only interleaved column ratios and
Group grid composition described above. Each appearance retains its existing
colors, corner radii and button shapes. See [appearance parity](mobile-appearance-parity.md).

### Personal and Group action consistency

Common functions share navigation slots, names, action sizing, dropdowns and
editors on both mobile and desktop. Retain palette/ledger-specific existing
corner and border treatment. Group-only operations stay in secondary navigation
or their domain workspace. See [ledger control parity](ledger-control-parity.md)
for the implemented mapping and distinct functions awaiting review.

### Compact records and scroll-aware add

Everyday Calendar defaults to Week with an available Month switch. Record lists
use subtle alternating primary/card mixtures, tighter vertical padding and
single-line category/note metadata. Selected/edited states remain distinct.
On Home and Transactions, both ledgers and device layouts use a centered wider
Add record action at the top; scrolling replaces it with a bottom-right floating
action using the existing calendar-add color and shape. Mobile clears bottom
tabs/safe areas; desktop also responds to independently scrolling transaction
rows. See [ledger control parity](ledger-control-parity.md#week-first-records-and-scroll-aware-entry-action).

Both ledgers' Home opens with the budget card: Spent and Budget beside a ring of
what's left (see [Overview dashboard](overview-dashboard.md#budget-card)). On the add-transaction form, the Frequent and Recent
suggestion rows (`SuggestionChips`) show only the chips that fit on one line and
never wrap; "See more" expands to all of them (`chipFitCount` in
`src/lib/chip-fit.ts`).

Record names always display with a capital first letter ("coffee" → "Coffee")
via `recordName()` in `src/lib/record-name.ts`. This is display-only: the stored
merchant keeps what the user typed, so search, rules, exports and edit fields
are unchanged. Use it wherever a transaction name is rendered in a list,
calendar agenda, report or detail title, in both the personal and group ledgers.

### Account header and combined planning navigation

The mobile ledger switcher sits beside page identity. The avatar opens
a menu of Settings, Appearance and Sign out; Settings holds the ledger's sections
and the person's account on one page.
Budget and Goals share one navigation slot with independent inner pages. Home
and Transactions keep their floating record button on phones, where it hides only
while scrolling down; desktop uses a labelled Add transaction button. The calendar agenda has no extra add button. See
[account and ledger navigation](account-and-ledger-navigation.md), which supersedes
the earlier scroll-dependent entry behavior and appearance navigation notes.

### Compact edit/delete actions and drag-safe text

Non-record workspaces use shared accessible pencil/trash buttons instead of
visible Edit/Delete labels; single-record details/editors and confirmation dialogs
keep explicit text, as do action menus. Category organizers share parent selection, multiple children,
drag ordering and attach/detach targets across ledgers. UI text cannot be selected
accidentally during taps/drags, while editable fields retain selection/copy/paste.
See [compact actions and category dragging](compact-actions-and-category-drag.md).

Manual Personal and Group entry forms expose the same required amount/category
rules, required asterisks and red outlined inline error states; see [manual-transaction-validation.md](manual-transaction-validation.md).

### Date-control feedback

Shared month selectors use a subtle themed hover fill on hover-capable devices,
with a slightly stronger pressed fill. Pointer clicks do not leave a native blue
outline. Keyboard focus uses a two-pixel inset primary-outline ring without
changing dimensions or clipping adjacent segments; forced-colors mode retains a
system Highlight outline. Calendar popover buttons share that focus treatment.
Motion transitions last 150ms and respect reduced-motion preferences. Both
appearances, ledgers and responsive shells use `date-controls.css`.

### Toggle switches

The shared Toggle is a named native button with switch semantics, keyboard
activation and a 44px target. Its off track mixes muted ink with card and keeps a
subtle inset edge so it remains visible on muted rows in both modes. On uses the
primary (or explicit accent) track and on-primary thumb; off uses a card thumb.
The thumb translates within the same 44×26px track over 150ms, respecting reduced
motion. Both appearances, ledgers and viewport layouts share this control.

## Three visual palettes

Appearance offers Vibrant, Cozy and Elegant on mobile and desktop. Cozy restores
the pre-artwork cream/sage/apricot colors; Elegant preserves the ivory/forest/
olive/ochre colors previously called Cozy. See [Cozy](cozy-palette.md),
[Elegant](elegant-palette.md) and [preference lifecycle](appearance.md).
Cozy and Elegant share current layout, shape and behavior rules; only color
mappings differ. Both retain full Light/Dark/System support in Personal and
Group. Vibrant selectors must exclude both palettes, rather than assuming
that every non-Cozy selection is Vibrant.

## Browser favicon

The tab favicon follows resolved root `--primary` and `--add-fg` tokens in all
visual themes and light/dark/system modes. PWA presentation synchronizes its SVG
data URL on root theme changes and Next metadata updates. It uses root tokens
so switching Personal/Groups cannot inherit rail-local colors. The static SVG
is a current Vibrant fallback with OS dark-mode support until runtime starts.
Manifest and installed home-screen icons remain independent OS-cached assets.

### Action buttons on phones

Every labelled action in a form, dialog, settings panel or record detail uses the
shared `action-button` class (`src/app/action-button.css`). Below 1024px it is full
width, at least 48px tall, with 10px corners and semibold control-size text, so
Save, Delete, Refund, Cancel and Invite share one shape. Colour alone separates
them: filled primary, red outline for destructive, neutral outline for the rest
(a muted fill in Cozy and Elegant, which have no visible hairline).

- Lesser actions near fields are filled with no outline on every screen size, because the
  fields are outlined boxes of much the same size. Transactions, goals, recurring items and
  Reset in the transaction filters do this. On phones `lesser-actions` also puts a line above
  them; desktop keeps their compact place. All but Reset carry an icon on every screen size.
- When editing a transaction, goal or recurring item, Save stays disabled until something
  differs from what was opened (`useEdited` for the last two).
- Several actions stack, one per line. A confirmation dialog's two answers share
  one row equally, and so do the lesser actions of a bar that floats over a list.
- Icon buttons, pills, tabs, menu items, toolbar tools, actions inside a list row
  or beside an input, and empty-state links are not action buttons.
- Desktop is unaffected: each screen's own classes still size the button there.

### Delete and logout controls

Delete and Log out labels and icons always use `--danger`, including idle,
hover and disabled states (disabled opacity may remain). The shared destructive
attribute preserves this semantic ink through palette overrides. Every deletion
requires an explicit confirmation; cancellation performs no mutation. Logout
is immediate, without a confirmation dialog.
Existing domain-specific review/re-authentication flows remain in place, while
`ConfirmAction` gates previously immediate delete actions. When the action is named after
what it means and deleting is only a consequence ("Group expense" in Check these),
`destructive={false}` keeps the trigger's own colours; the confirmation stays red. Shared logout links
use the existing logout route directly.

### Shared tabs, switches and navigation

Use the [shared selection and navigation primitives](shared-navigation.md) for
new content tabs, segmented switches and page navigation. Content-tab scroll
stabilization is opt-in; filters and routes retain their own domain behavior.
Common controls preserve semantic colors, 44px targets, visible keyboard focus
and reduced-motion support across every appearance and device layout.

## Shared selection controls

Content tabs, segmented filters and page/context navigation share the internal
`selection-presentation` attributes and `selection-controls.css` visual foundation.
Use `ui/Tabs`, `ui/SegmentedControl` or `ui/Navigation` according to behavior; do
not implement a fourth selected-item style. Shared `shape` (`pill`/`rounded`),
`size` (`slim`/`compact`/`regular`) and semantic appearance presets own the track, item
and indicator together. Use the icon slot and translated label, and reserve
`className` for surrounding placement/width. All sizes keep 44px targets and
semantic focus/disabled/selected states. `slim` matches `compact` on desktop; on phones
the track is 46px tall, the height of the month picker, because the gap around the fill
is part of each button. Trends uses it. See [shared navigation](shared-navigation.md)
for exact APIs, palette-specific preset roles, routing and keyboard contracts.

### Typography consistency follow-up

Body text is 14px, metadata and labels 12px; controls remain 14px for fine
pointers and 16px for touch devices. The control font weight is normal (400),
including search; placeholders inherit every font property from entered text.
Search uses the short “Search transactions” hint. The touch control floor can
make editable text slightly larger than metadata deliberately, preventing iOS
focus zoom without disabling accessibility scaling. Do not shrink only a
placeholder to disguise this difference or add per-theme typography overrides.

### Selection label sizing

Shared segment controls use content-based minimum item widths and unbroken
labels. Their container may scroll horizontally when translations or browser
text scaling exceed available width. Never combine zero flex bases,
`min-width: 0`, and `overflow-wrap: anywhere` for segment labels: intrinsic-width
controls then shrink below even short words. Arrow-key navigation reveals the
focused option in the scroll track. The bottom bar drops its labels while scrolling and the
navigation rail truncates its own; this sizing rule belongs to segments/content tabs.

Local extraction-regression audit (November 5, 2026): Appearance labels stay on
one line at 320px and 393px across all six palette/mode combinations. Calendar
view/recent-record controls, Budget content tabs, report periods and cash-flow
controls were checked with English and French labels; desktop Budget tabs were
also measured at 1280px. Full tests, lint and production build pass. Keyboard
regression coverage checks that the next enabled tab is revealed, including
Home/End and RTL behavior. Sidebar and bottom-navigation wrapping is preserved.
Import/Export tabs were also measured on mobile and desktop; desktop Appearance
was opened through Account and its labels measured at one line each. No
palette-specific size overrides or reduced font sizes were introduced.

### Filled selection invariant

Content tabs, calendar segments and pressed-choice groups use the active theme's
primary fill and on-primary text on desktop and mobile, in light and dark modes.
Palette-specific selected-state inset outlines are removed; color palettes may
change token values, not substitute an outlined selection treatment. Navigation
retains its quieter rail fill. Keyboard `:focus-visible` remains a separate
accessible outline and must not be confused with a persistent selection border.
Calendar cells use the same quiet selected fill with a primary-filled day number;
legacy persistent selected-day outlines are removed across palettes. A keyboard
focus ring still identifies focus separately from the selected date.
Calendar segment pills and 16px day-cell corners now also use the same geometry
in every appearance, matching Elegant rather than Vibrant's former rectangular
variant. Explicit shared `shape` props remain available for other controls.
Local verification: all six appearance combinations at desktop width report no
selected-segment box shadow, 999px calendar segment corners, and no resting
selected-day outline with 16px day-cell corners. Keyboard focus rules remain.

### Ledger switcher surfaces

The mobile ledger trigger uses the semantic muted surface and a 44px hit
target. The desktop trigger uses the sidebar's soft fill and hover roles, with
an icon-only target in the collapsed rail. The popup uses the active ledger's
card, text, edge and focus tokens. The active destination adds a checkmark and
muted fill across all appearances and modes. See
[ledger switcher](account-and-ledger-navigation.md#ledger-switcher).

### Mobile workspace behavior

Below 1024px, both ledger shells use one bounded visual-viewport page scroller
and a non-scrolling bottom navigation sibling. Safe areas, keyboard geometry,
44px tab target minimums, record clearance and 150–200ms
reduced-motion-aware entrance effects are shared across all six theme modes.
Existing colors, typography and card shapes remain authoritative. See
[mobile PWA experience](mobile-pwa-experience.md) for implementation and device
acceptance coverage.

### Ledger toolbar hover

With a mouse, the Transactions and category search boxes strengthen their edge,
and Filters also takes the muted fill and full ink. An open Filters button and a
focused search box keep their own states. Touch screens show no hover.

On desktop the search box and Filters button sit inside the toolbar card, so both take
the canvas fill (`bg-bg`), like the category search. Cozy and light Elegant have no
visible hairline, and card-coloured controls disappear there. On phones they sit on the
canvas and keep `bg-card`.
Cozy and Elegant also give Saved, Split & settle and the unselected types that fill on
desktop, because they draw no border there. Cozy has no colour per type in this row: its
pastels stood out more than the selected type. The selected type is a solid primary
fill without an outline in every appearance and on every screen size.

### Action button hover

With a mouse, every labelled action responds: primary buttons lighten, neutral ones
such as Cancel take the muted fill and full ink, and red-outlined ones such as
Delete take an 8% `--danger` wash under their label. The rules live in `hover.css`
and match the shared `action-button` class and the red outline, so a new button gets
them without its own hover classes. Disabled buttons and touch screens show none.

### Text field focus

A focused text box or dropdown shows one edge: the 2px ring sits on its own
border instead of 2px outside it. [`field-focus.css`](../src/app/field-focus.css)
applies this to every bordered `input`, `textarea` and `Select` in all palettes
and is imported last. Buttons and checkboxes keep the offset ring, invalid fields
keep their danger edge. A borderless input directly inside a bordered box (budget amounts,
category name) leaves the ring to the box; the same file does this for all of them. Don't add a `focus-visible:ring-*` to such a field: it shows as a
second outline. The login form draws its invalid focus edge itself, in danger.

### Transaction field focus boundaries

Transaction entry/edit controls use a single two-pixel focus outline inset onto
its rounded border, matching validation geometry. Amount entry draws this on
its outer `.transaction-amount-field` surface via `:focus-within`; the inner
input suppresses its separate theme outline. Other transaction inputs/select
triggers use the same edge treatment. Focus uses the semantic focus token,
invalid fields retain danger, and forced-colors mode uses Highlight. This rule
is shared by all three appearances, light/dark, both ledgers and screen sizes.

### Toast feedback

Shared toasts sit top center on every screen, below the safe area on phones, where
the bottom is already taken by tabs, the record button and the pager. They are
at least 68px tall and 480px wide on desktop. Below 1024px they match the page column:
408px, or the screen width less a 16px gutter on phones.

- **Colour:** a tinted card with a matching outline and filled icon, green for success
  and red for errors. Everything derives from `--pos` or `--danger` mixed with `--card`
  and `--fg` in `src/app/toast.css`, so palettes and dark mode need no overrides.
- **Content:** pass a sentence, or `{ title, detail }` when there are specifics: the
  outcome on the first line ("Expense added"), names and amounts on the second.
- **One transaction:** use `useTransactionToast` for Personal added, saved and deleted,
  and for a deleted Group record. Adding offers Undo, which deletes the new record.
- **Actions:** at most two. The last is filled, so put Undo there; the first stays
  plain. Fills are 36px tall inside 44px targets.
- **Dismissal:** swipe up on touch (`useSwipeUp`), or the close button. Touch phones
  hide the close button when there are action buttons, to leave room for the message.
- **Timing:** success expires after 5 seconds; errors and actionable feedback get 8
  unless the caller sets a duration. Mouse hover, keyboard focus and a finger on the
  toast pause the remaining time. Identical active messages are deduplicated.
- **Motion:** a short fade and slide in `src/app/toast.css`; none with reduced motion.
- **Announcements:** errors are assertive, successes polite.

### In-page alerts

[`PageAlert`](../src/components/ui/PageAlert.tsx) is the one card for messages that sit
in the page: an icon, a bold title and a detail line. It shares the toast's shape but
uses the theme accent (`src/app/page-alert.css`), or red when something failed
(`tone="error"`, which is also announced). Use a toast to confirm what someone just
did, and this for something they still need to know.

- **Several of one kind** use [`PageAlertSummary`](../src/components/ui/PageAlertSummary.tsx):
  one card with a count, **View** to open a scrolling list inside it, and one close
  button for all. Never stack repeated alerts; they push the page's content down.
- **Used by:** every boxed message in a page, such as bank sign-ins, group share notices,
  import and loading errors, and confirmations. Don't draw another box for one.
- **Dismissible** when it is one-time news. Standing explanations have no close button.
  It sits in the top right corner.
- **With an action,** the whole card opens it. It can have a close button as well, as the
  bank sign-in alert does. The action drops under the text when the card is too narrow
  for both, whatever the window size.
- **Field and form errors** stay as red text beside the field.

### Transaction modal

There is one transaction modal for both ledgers. Personal and Group, Add and
Edit, desktop and phone all render `TransactionDialog`: amount, type, category
with Frequent chips, merchant with Recent chips, then date beside Business
(Personal) or Paid by (Group), with the extras under **More details**. Save is
pinned (desktop footer, phone header), so it never needs scrolling; only the
fields scroll on short desktop windows. Do not build a separate layout for a new
entry point; extend the shared form. Details:
[shared transaction entry](shared-transaction-entry.md).

Transaction Add/Edit dialogs show an indeterminate primary-colored saving bar
immediately below the persistent modal header. The shared form portals this status
to the shell for both ledgers and responsive layouts. Save retains its Saving…
label without a second spinner; the form is aria-busy and its scrolling fields
are inert during submission, preserving the visible draft while blocking edits.
Reduced motion uses a static full-width bar. Existing adapter errors remain inline
and preserve the draft; successful saves retain their normal close/toast flow.

## Pill (one component)

Every interactive pill in the app is `Pill` (`src/components/ui/Pill.tsx`, styled
in `src/app/pill.css`): applied filter chips, Frequent/Recent quick-picks, date
shortcuts, the All / Expenses / Income row (Personal and Group), Saved and the
import review filters. Do not hand-roll a `rounded-full` button; extend `Pill`.

- **Size:** 28px with a mouse, 32px on a coarse pointer (pointer capability, not
  viewport width, as in `typography.css`), `px-2.5`, 12px / 13px text, 44px minimum
  width so a short word stays a pill. On a coarse pointer an invisible `::before`
  keeps the 44px tap area; rows that clip overflow (`SuggestionChips`) keep a 44px
  band, and wrapping rows use `.pill-row` for gaps that stop hit areas overlapping.
- **States:** `selected` makes it a toggle (`aria-pressed`, filled `bg-primary` /
  `text-onprimary`); `removable` adds a trailing ✕ that turns `--danger` on hover
  and keyboard focus (the pill is the remove button and needs an `aria-label`);
  `tone="attention"` tints an unselected pill. Unselected hover changes only text
  and border so Cozy/Elegant per-kind tints (`data-filter-kind`) keep their fill.
- **Hooks for palettes:** selected pills keep the `bg-primary` class, and the type
  row passes `cozy-type-chip` plus `data-filter-kind`, which the Cozy and Elegant
  stylesheets key on. Colours are semantic tokens only.
- **Category filter chips:** no `Category:` prefix, the category's `EntitySymbol`
  as icon. `groupCategoryChips()` (`src/lib/transactions/filter-category-chips.ts`)
  collapses a parent whose children are all selected into one chip; partial
  selections show short names, with the full path only when two would clash. The
  accessible label keeps the full meaning and the Filters badge counts chips.
- **Not pills:** small non-interactive status badges (Excluded, counts, tags) are
  inline text, not controls, and keep their own compact sizing.
