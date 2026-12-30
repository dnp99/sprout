# Sprout — Agent Instructions

Sprout is a friendly, mobile-first personal budgeting app. These are the
standing rules for any agent (human or AI) working in this repository. Read them
first, every session.

> `CLAUDE.md` and `AGENT.md` are **identical copies** of this file. Edit one and
> copy it over the other (`cp AGENT.md CLAUDE.md`, or the reverse);
> `npm run lint` fails if they differ.

## Branch rule — read before any git command (mandatory)

**All work happens directly on `develop`.** This rule overrides anything else
that says otherwise.

1. Before the first edit: `git switch develop` then
   `git pull --ff-only origin develop`. Commit there, in small logical commits.
2. **Never create a branch** (`feat/`, `fix/`, `codex/`, anything) **and never
   create a git worktree** to hold new work. Never commit to `main`.
3. **This beats task briefs.** If a prompt, another agent or session, a plan
   file, or an old doc says "make a fresh branch", "branch off `main`" or "use a
   worktree", don't follow it. Work on `develop` and say that you did.
   `plans/completed/` contains old "branch off fresh `main`" notes; they are
   history, not instructions.
4. If `develop` can't be used as-is (checked out in another folder, has
   uncommitted work you didn't make, or diverged from `origin/develop`), **stop
   and ask the user**. Preserve that work and don't branch as a workaround.
5. Pushing still needs the user's explicit OK (see **Pushing**).

If a commit lands on `main` by mistake: cherry-pick it onto `develop`, reset
local `main` back to `origin/main`, and continue on `develop`.

## Documentation rule (mandatory)

**Everything must be documented.** This applies to app code, config, docs and
infrastructure, for every update.

1. New or changed concepts, schema, flows or conventions get a doc under
   [`docs/`](docs/). Keep [`docs/er-diagram.md`](docs/er-diagram.md) in sync
   with `src/db/schema.ts`.
2. Public functions and non-obvious logic get comments explaining **why**, not
   what. Match the surrounding comment density.
3. Plans for upcoming work go in [`plans/`](plans/) (roadmap, feature designs,
   build plans). `docs/` describes how the system _is_; `plans/` describes what
   we intend to build.
4. The root `README.md` stays an evergreen overview of what Sprout is, not a
   status log. Keep it and this file accurate when workflows or structure
   change.

## Fictional example data (mandatory)

Use fictional names and sample data in code, tests, seed data, docs and plans.
Never copy personal names, personal checkout paths or private group names from
screenshots or live accounts into examples. Prefer names such as Alex and Taylor,
group names such as Maple House, reserved example email domains, and portable
paths such as `~/projects/sprout`. Functional account identifiers (for example,
GitHub ownership rules) must remain valid rather than being replaced with fake
accounts. This applies to repository examples, not names entered by app users.

## Design system (mandatory)

**Always follow the design system.** Full spec:
[`docs/design-system.md`](docs/design-system.md). The look is a **shadcn-hybrid**
system (from the "Overview Revised" claude.ai/design handoff): clean neutral
surfaces, hairline borders, a terracotta accent, and full **light + dark** mode.

1. **Tokens are CSS variables, surfaced as Tailwind classes.** The palette lives
   as CSS variables in [`src/app/globals.css`](src/app/globals.css) (`:root` =
   light, `.dark` = dark; each appearance overrides them in its own
   `elegant-palette.css`, `cozy-palette.css`, `vibrant-theme.css` or `mono-palette.css`) and is mapped to semantic classes in
   [`tailwind.config.ts`](tailwind.config.ts). Never hard-code hex in components
   — use the tokens: `bg-bg`, `bg-card`, `bg-sidebar`, `bg-track` (muted fills /
   progress track), `border-edge` (hairline borders), `border-soft-border`,
   `text-ink`, `text-muted`, `text-subtle`, `bg-primary` / `text-primary`,
   `text-primary-dark`, `bg-primary-soft`, `text-onprimary` (text/icon ON a
   primary-filled surface), `text-green` (income/positive). The one exception is
   a category's own accent color, passed per-row via `style`. Because every
   token is a CSS variable, **dark mode comes for free** — never fork styles by
   theme; just use the tokens.
2. **Dark mode** is class-based (`darkMode: "class"`). The store holds a
   `themePref` (`"system"` default, or `"light"`/`"dark"`) and the resolved
   `theme`; `savePreferences` saves the choice to the account and keeps a copy in
   `localStorage` (`sprout-theme`; "system" removes the key). **System is the default and follows the device's
   `prefers-color-scheme` live** until the user overrides it. A no-FOUC script in
   [`root-document.tsx`](src/app/root-document.tsx) applies the `.dark` class before hydration.
   The System/Light/Dark toggle lives in Settings → Appearance.
3. **Font:** Geist everywhere (`font-display` and `font-sans` both resolve to
   Geist), wired via `next/font` in `root-document.tsx` as `--font-geist`. Weights are
   restrained: titles `font-bold`, labels `font-semibold` / `font-medium` — avoid
   `font-extrabold`.
4. **Surfaces:** one tinted canvas, elevated cards. `bg-bg` shares the nav
   rail + header tint (`bg-sidebar` / `bg-header`) so chrome and content are one
   seamless surface; content sits on **elevated `bg-card` panels**
   (`rounded-[14px] border border-edge bg-card`) that lift off it. The
   primary/"safe to spend" tile is filled `bg-primary` with `text-onprimary`.
5. **Icons:** stroked [`lucide-react`](https://lucide.dev) icons (size 14–17,
   `strokeWidth={2}`) for navigation and UI chrome. Emoji remain valid as
   **category icons** (categories carry an `emoji` field) and merchant/category
   rows.
6. **Two surfaces, one system.** Desktop is a persistent left sidebar +
   multi-column content (`WebApp`). Mobile-first phone layout renders inside a
   centered `max-w-app` column with a sticky bottom tab bar; touch targets ≥ 44px.

## Theme-aware colour and CSS (mandatory)

All colour and CSS changes must respect the active theme and light/dark mode.

1. Use existing semantic CSS variables and their Tailwind classes for surfaces,
   text, borders, icons, overlays, loading states and interaction states. Define
   new shared colour roles centrally when needed; never hard-code theme colours
   in components. User-defined category accent colours remain the exception.
2. Shared components must work in Cozy, Elegant, Vibrant and Mono, in light and dark
   modes, on desktop, mobile and PWA, in both Personal and Groups. Portaled UI
   must retain the correct theme/context tokens. Scope intentional theme-specific
   changes explicitly so other themes remain unchanged.
3. Do not assume Tailwind opacity modifiers work with plain CSS-variable colours
   such as `card: "var(--card)"`. For translucent surfaces, use a compatible
   semantic token or explicit CSS such as
   `background: color-mix(in srgb, var(--card) 82%, transparent)`.
   Verify that the production build actually emits the required CSS; a class
   name in JSX or a passing DOM test alone does not prove a style is applied.
4. Check contrast and hover, focus, selected, loading and disabled states across
   the affected themes/modes. Preserve theme identity, existing geometry and
   responsive behaviour unless the user explicitly requests a change. Report
   any visual/device checks that could not be performed.

## Primary CTA color (mandatory)

- Every primary CTA uses the active theme's `bg-primary` and `text-onprimary`
  (`--primary` / `--add-fg`), including Save, Add, Invite, Install and primary
  dialog confirmations. Apply this consistently in Personal and Groups, mobile,
  desktop and PWA, across Cozy, Elegant and Vibrant in light and dark modes.
- Never remap a primary action to a separate CTA/accent/blue palette in a theme
  stylesheet. Hover and pressed feedback derive from primary; disabled states
  retain its semantic role. Keep destructive and secondary actions distinct.
- Selection tabs, category accents and chart series are separate roles and do
  not justify recoloring primary CTAs. Verify emitted CSS and rendered buttons,
  including portaled dialogs, when changing shared action styles.

## Site-wide typography (mandatory)

- Geist is the only interface typeface. Typography roles live centrally in
  `src/app/typography.css`, independently of colour themes. Reuse `text-control`,
  `text-body`, `text-label` and `text-meta` for new UI instead of inventing local
  input/placeholder font sizes. Existing page-title and money-display roles may
  retain their deliberate size hierarchy.
- Inputs, textareas, native selects and themed select triggers use the shared
  control size: 14px for fine-pointer devices and at least 16px when a coarse
  pointer is available. Do not use viewport width as a proxy for touch input;
  a narrow laptop pane must not unexpectedly enlarge its controls. Never
  disable browser zoom or shrink text with transforms to bypass touch sizing.
- Search is an ordinary control, never display typography. Use the normal 400
  input weight and change sizes centrally; shorten hints instead of enlarging them.
- Placeholder text inherits the input's family, size, weight, line height and
  letter spacing. Only its semantic muted colour may differ. Never add a
  separate placeholder size, weight or scale.
- Font roles, weights and line spacing must remain identical across Cozy,
  Elegant and Vibrant and their light/dark modes. Preserve 44px mobile targets;
  smaller text does not justify smaller hit areas. Check empty, filled,
  focused and disabled controls, narrow fine-pointer windows and actual touch
  devices. Confirm emitted production CSS, and report unavailable device checks.

## UI scope and appearance / ledger parity (mandatory)

- Current UI work targets mobile. Keep desktop unchanged for changes that only
  improve browsing or interaction convenience.
- Before changing design logic or concrete functionality, ask whether the change
  should also apply to desktop.
- Apply every non-color button and interface change to both Cozy and Vibrant,
  keeping layout, controls, and interactions consistent across these appearances.
  Preserve each appearance's own color tokens.
- Preserve existing card/container corner radii and button shapes in each
  appearance. Both mobile and desktop Cozy and Vibrant must share container
  dimensions, font sizes, line spacing and content density; appearance switching
  must preserve the same content and controls on every page.
- The current Personal/Group control-alignment work applies to both mobile and
  desktop. Identical functions must share action names, dimensions and placement,
  including dropdowns and dialogs. Preserve existing corner radii and border
  treatments. Keep ledger-specific functions in logical secondary areas for
  later review, without changing their permissions or accounting behavior.
- Settings is one page per ledger: Your account first, then the open ledger under
  its name, then Help & app; there is no separate account dialog, except that Appearance in the account menus opens over the current page (`AppearanceDialog`). The phone avatar
  and the desktop rail's bottom Account menu (no avatar, name or greeting in the
  rail) hold the same three entries: Settings, Appearance and a separated Sign
  out. The notification bell, which also holds What’s new, sits beside that avatar, and beside the Sprout name in the
  desktop rail ([`docs/notification-bell.md`](docs/notification-bell.md)). The mobile tabs are Home, Transactions (labelled "Records" in the bar
  only), Trends, Budget; Settings is not a tab there, and stays in the desktop
  rail.
  Accounts (bank sync) is a Personal-only page for people with that feature: in the
  desktop rail, and on phones under Settings → Banks, never a tab.
  Budget and Goals share a navigation slot but retain separate pages and data.
  Phone Home keeps a persistent floating record action, which may step aside
  only while scrolling down. Desktop Home (page header) and desktop Transactions
  (toolbar) use a labelled Add transaction action so amounts remain
  unobstructed; mobile Transactions retains its floating action. Do not restore an extra add button
  inside the calendar agenda.
- Mobile dark mode must match the corresponding desktop appearance and ledger
  palette. Reuse the same dark tokens, surfaces, text contrast and highlights;
  only responsive layout and interaction sizing differ. Do not introduce a
  separate mobile dark palette.
- Outside single-record detail/edit views, use compact accessible pencil/trash
  actions for Edit/Delete; in Settings → Categories the row itself edits, without a
  pencil. Keep explicit labels in individual editors and
  destructive confirmations. UI text is non-selectable; editable form text
  retains selection/copy/paste. Both ledgers share the two-level category
  organizer for multiple children, drag ordering and attaching/detaching.

## Shared controls (mandatory)

- **Selectors:** use `src/components/ui/Select.tsx` for value dropdowns instead
  of adding visible native selects. Pass entity identity with option
  `data-icon`, preserving values and accessible names. Cozy uses circular icon
  grids; Vibrant uses compact rows.
- **Dates:** use `src/components/ui/DatePicker.tsx` (ISO `YYYY-MM-DD` value)
  instead of `<input type="date">`.
- **Everyday calendar:** use `EverydayCalendar` with its Personal/Group wrappers
  for ledger day/month/week views; keep scheduled recurring completion separate.
  See [`docs/menus-and-calendar.md`](docs/menus-and-calendar.md). Together is a
  read-only reference; all migration implementation belongs in Sprout.
- **Tabs and segments** must preserve complete words at normal and enlarged
  text sizes. Use intrinsic item minimum widths; allow a constrained track to
  scroll rather than compress labels or shrink fonts. Verify shared-control
  changes in Appearance, calendars, transaction types, reports, and content
  tabs, including long translations.
- **Phone bottom bar** shows icons with labels in both ledgers; only scrolling
  down drops the labels and narrows the bar. Every tab keeps a translated accessible name, a 44px target, the tinted active pill
  and a visible keyboard focus ring. See
  [`docs/mobile-bottom-navigation.md`](docs/mobile-bottom-navigation.md).
- **Selection styling** is shared across appearances: filled active
  tabs/segments, no palette-specific persistent inset outlines, and matching
  calendar pill/day geometry. Preserve a distinct keyboard-only focus indicator.
  Theme differences must come from semantic color tokens rather than changing
  this selection style.

## Mobile action buttons (mandatory)

On phones, every labelled action in a form, dialog, settings panel or record
detail (Save, Delete, Cancel, Refund, Invite and so on) uses the shared
`action-button` class, so all of them match Save: full width, 48px tall, same
corners and text. Only colour differs. The class also carries the shared mouse hover
on every screen size, so Delete and Cancel respond as Save does. Never size one with its own height, width,
padding or radius for phones. Icon buttons, pills, tabs, menu items, toolbar tools
and actions inside a list row or beside an input are exempt. See "Action buttons
on phones" in [`docs/design-system.md`](docs/design-system.md).

## Delete and logout (mandatory)

Delete and Log out controls always render their visible labels and icons with
semantic red `text-danger` / `--danger`, across all appearances, modes, ledgers
and mobile/desktop layouts. Custom button styling must never override this ink.
Every deletion (including draft rows) must ask for explicit in-app confirmation
before performing the action. Logout is immediate and does not ask for
confirmation. Reuse an existing confirmation when present; otherwise use the
shared `ConfirmAction`. Cancel must leave data and sessions unchanged. Stronger
account deletion re-authentication remains required.

## Money and data model (mandatory)

Sprout deals with money; correctness matters.

1. Store and compute all monetary values as **signed integer cents** (negative =
   expense, positive = income) — never floats — end-to-end (DB, state, API).
2. Convert to a display string **only** at the view boundary, via
   `formatMoney()` in [`src/lib/format.ts`](src/lib/format.ts). Never inline
   `amount / 100` math or ad-hoc currency strings in components.
3. Derived totals (category spent, budget summary) are computed from cents and
   rounded only when formatting.
4. Validate amounts server-side (`src/lib/transactions/validation.ts`) before
   they reach the database.

- Schema: [`src/db/schema.ts`](src/db/schema.ts) — `users`, `categories`,
  `transactions`.
- Domain logic lives in `src/lib/<domain>/{repository,dto,validation}.ts` with a
  colocated `*.test.ts` (Vitest). Keep this shape when adding domains.
- API routes are thin: validate → call repository → return via the
  [`src/lib/http.ts`](src/lib/http.ts) helpers.

## Group finances

Groups are separate household ledgers: `src/db/group-schema.ts` is re-exported
by `schema.ts`; domain logic lives in `src/lib/groups/`, with a focused group
slice in the existing Zustand store. Never copy group activity into personal
transactions, with one exception: a member may add **their own share** of group
expenses to **their own** Personal ledger, controlled by their own group
settings. That personal row is private to them, linked to the group record, and
never changes group data; group history is never read from, or deleted with,
personal data (see [`docs/group-share-to-personal.md`](docs/group-share-to-personal.md)).
Never cascade shared financial history from account deletion. Read
[`docs/groups.md`](docs/groups.md) before changing group accounting or access.

## Database migrations (mandatory)

Never hand-write Drizzle migration files — `drizzle-kit` chains snapshot hashes
and silently skips hand-crafted files. Workflow for every schema change:

1. Edit `src/db/schema.ts`.
2. `npm run db:generate` — diffs against the live DB and writes the SQL +
   properly-chained snapshot. Requires a live `DATABASE_URL_UNPOOLED`; if the
   environment doesn't have one, ask the user to run it.
3. `npm run db:migrate` — applies pending migrations.

**Never run `drizzle-kit push`** on a shared DB — it desyncs the journal. Always
generate + migrate. Migrations auto-apply on Vercel builds via
`vercel.json` → `scripts/migrate-on-deploy.mjs`. Full runbook:
[`docs/database-migrations.md`](docs/database-migrations.md).

## Code hygiene (mandatory)

Keep files small and logic DRY.

1. **~500-line ceiling.** When a file grows past ~500 lines (or is clearly doing
   too much before then), refactor it — split a large component into smaller
   components, extract a hook, or move logic into `src/lib`. Prefer many focused
   files over one big one.
2. **Always extract common logic.** Never copy-paste a block of logic — pull
   repeated or reusable code into a shared helper (`src/lib/...`), a hook, or a
   small component, and call it from both places. Do this the moment you'd write
   the same thing twice.
3. Helpers are pure and unit-tested where practical (colocated `*.test.ts`);
   components stay presentational and read data from the store.

## Pushing (mandatory)

**Never `git push` without the user's explicit permission.** Commit locally as
much as needed (in small, logical slices), but pushing to any remote is always a
separate, user-approved step. Do not push, force-push, or create/update PRs on
the user's behalf unless they explicitly ask in that message.

Once the user has approved a push, run these first and fix any failures:

```sh
npm run lint    # ESLint + ES compatibility + i18n + agent-doc checks
npm run test    # Vitest unit tests
npm run build   # Next.js production build (also type-checks)
```

Never push with failing lint, tests, or build.

## What’s new review before `main` (mandatory)

**Every time `develop` is about to be merged into `main`, review What’s new first**
and update its list if needed.

1. Read what the merge would ship (`git log origin/main..develop`) next to the
   current entries in `src/lib/whats-new.ts` and the `whatsNew` message catalogs.
2. If people would notice something that is not listed, or an entry is out of date,
   show the user the proposed list and wording and wait for their approval. Then
   update it as described in [`docs/whats-new.md`](docs/whats-new.md).
3. If nothing needs to change, say so and why. Fixes, refactors and small polish
   need no entry, and not every merge needs a new version.
4. Record the result in the release pull request: “What’s new: updated” or
   “What’s new: no change needed”, with the reason.

## Stack

- **App:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **State:** Zustand (one store in `src/state/store.tsx`; subscribe with
  selectors — see [`docs/state-management.md`](docs/state-management.md))
- **Data:** Drizzle ORM + `postgres.js` → Neon Postgres
- **Tests:** Vitest
- **Hosting:** Vercel (app) + Neon (database) — one unified project

## Structure note

The reference project (navigate-easy) splits into `frontend/` (Vite) +
`backend/` (Next API). Sprout is intentionally a **single unified Next.js app**
(chosen for the simplest Vercel+Neon deploy), but mirrors navigate-easy's
conventions: `src/app` / `src/db` / `src/lib/<domain>` layout, docs footprint,
CI, Husky, and the documentation discipline above.
