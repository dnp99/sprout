# Sprout — Claude Instructions

Sprout is a friendly, mobile-first personal budgeting app. This file is the
standing brief for any coding agent working in this repo. Read it first, every
session.

## Branch rule — read before any git command (mandatory)

**All work happens directly on `develop`.** This is the rule in
[`AGENT.md`](AGENT.md) and it overrides anything else that says otherwise.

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
   and ask the user**. Don't branch as a workaround.
5. Pushing still needs the user's explicit OK (see **Pushing** below).

## Documentation Rule (mandatory)

**Always document everything.** See [`AGENT.md`](AGENT.md) for the full rule. In
short:

1. New concepts, schema, or flows get a doc under [`docs/`](docs/). Keep
   [`docs/er-diagram.md`](docs/er-diagram.md) in sync with `src/db/schema.ts`.
2. Public functions and non-obvious logic get comments explaining **why**, not
   what. Match the surrounding comment density.
3. Plans for upcoming work go in [`plans/`](plans/) (roadmap, feature designs,
   build plans). `docs/` describes how the system _is_; `plans/` describes what
   we intend to build. The root `README.md` stays an evergreen overview of what
   Sprout is — not a status log.

## Design System (mandatory)

**Always follow the design system.** Full spec:
[`docs/design-system.md`](docs/design-system.md). The look is a **shadcn-hybrid**
system (from the "Overview Revised" claude.ai/design handoff): clean neutral
surfaces, hairline borders, a terracotta accent, and full **light + dark** mode.

Key rules enforced every session:

1. **Tokens are CSS variables, surfaced as Tailwind classes.** The palette lives
   as CSS variables in [`src/app/globals.css`](src/app/globals.css) (`:root` =
   light, `.dark` = dark) and is mapped to semantic classes in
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
   `theme`; `setThemePref` persists the choice to `localStorage` (`sprout-theme`;
   "system" removes the key). **System is the default and follows the device's
   `prefers-color-scheme` live** until the user overrides it. A no-FOUC script in
   [`layout.tsx`](src/app/layout.tsx) applies the `.dark` class before hydration.
   The System/Light/Dark toggle lives in Settings → Appearance.
3. **Money is always integer cents** end-to-end (DB, state, API). Only
   `formatMoney()` in [`src/lib/format.ts`](src/lib/format.ts) converts cents to
   display strings. Never do `amount / 100` math in a component.
4. **Font:** Geist everywhere (`font-display` and `font-sans` both resolve to
   Geist), wired via `next/font` in `layout.tsx` as `--font-geist`. Weights are
   restrained: titles `font-bold`, labels `font-semibold` / `font-medium` — avoid
   `font-extrabold`.
5. **Surfaces:** one tinted canvas, elevated cards. `bg-bg` shares the nav
   rail + header tint (`bg-sidebar` / `bg-header`) so chrome and content are one
   seamless surface; content sits on **elevated `bg-card` panels**
   (`rounded-[14px] border border-edge bg-card`) that lift off it. The
   primary/"safe to spend" tile is filled `bg-primary` with `text-onprimary`.
6. **Icons:** stroked [`lucide-react`](https://lucide.dev) icons (size 14–17,
   `strokeWidth={2}`) for navigation and UI chrome. Emoji remain valid as
   **category icons** (categories carry an `emoji` field) and merchant/category
   rows.
7. **Two surfaces, one system.** Desktop is a persistent left sidebar +
   multi-column content (`WebApp`). Mobile-first phone layout renders inside a
   centered `max-w-app` column with a sticky bottom tab bar; touch targets ≥ 44px.

## Group finances

Groups are separate household ledgers: `src/db/group-schema.ts` is re-exported
by `schema.ts`; domain logic lives in `src/lib/groups/`, with a focused group
slice in the existing Zustand store. Never copy group activity into personal
transactions or cascade shared financial history from account deletion. Read
[`docs/groups.md`](docs/groups.md) before changing group accounting or access.

## Data model & money

- Schema: [`src/db/schema.ts`](src/db/schema.ts) — `users`, `categories`,
  `transactions`. Money columns are signed integer **cents** (negative =
  expense, positive = income).
- Domain logic lives in `src/lib/<domain>/{repository,dto,validation}.ts` with a
  colocated `*.test.ts` (Vitest). Keep this shape when adding domains.
- API routes are thin: validate → call repository → return via the
  [`src/lib/http.ts`](src/lib/http.ts) helpers.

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

## Pre-push checklist (mandatory)

Once the user has approved a push, run these first and fix any failures:

```sh
npm run lint    # ESLint + ES compatibility check
npm run test    # Vitest unit tests
npm run build   # Next.js production build (also type-checks)
```

Never push with failing lint, tests, or build.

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

## Branch workflow (mandatory)

Work directly on `develop`, never on a new branch or worktree. See the
**Branch rule** at the top of this file and [`AGENT.md`](AGENT.md).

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

## Shared selectors and everyday calendar

Use `src/components/ui/Select.tsx` for value dropdowns instead of adding visible
native selects, and `src/components/ui/DatePicker.tsx` (ISO `YYYY-MM-DD` value)
instead of `<input type="date">`. Pass entity identity with option `data-icon`, preserving values
and accessible names. Cozy uses circular icon grids; Vibrant uses compact rows.
Use `EverydayCalendar` with its Personal/Group wrappers for ledger day/month/week
views; keep scheduled recurring completion separate. See
[`docs/menus-and-calendar.md`](docs/menus-and-calendar.md). Together is a read-only
reference; all migration implementation belongs in Sprout.
