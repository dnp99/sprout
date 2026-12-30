# Sprout 🌱

Sprout is a friendly, mobile-first personal budgeting app. It helps people see
how much they can safely spend, track where their money goes by category, and
stay on top of goals and bills — and it lets you **log expenses without opening
the app**, by dictating to a **Siri Shortcut** or texting a **WhatsApp** bot.
Clean, friendly design with full light + dark mode.

Live at **[www.sprout-money.ca](https://www.sprout-money.ca)**.

## What it does

- **Groups** — separate household ledgers with monthly budgets, expense splits,
  invitations, refunds, immediate repayment tracking, and bulk ledger edits, exports
  and cross-group copying. Category organization supports two levels and reviewed merges. See [`docs/groups.md`](docs/groups.md).
- **Appearance** — Vibrant, Cozy, Elegant and Mono themes, each with System/Light/Dark mode.
- **Overview** — a compact Personal/Group snapshot with summary cards, independent
  calendar and recent activity, budget progress, frequent spots, and a Trends preview.
- **Safe to spend** — a clear headline number of what's left to spend this cycle.
- **Budgets** — set a monthly budget and give every category an allocation.
- **Categories** — track spending per category with progress toward each budget.
- **Transactions** — log expenses and income; browse recent activity and history.
- **Everyday calendar** — explore daily spending in month/week views, review
  history and add records for a selected date in Personal or Group Overview.
- **Import** — bring in any bank/budget-tool CSV (Monarch preset or map your own
  columns), repeatably and without duplicates, with optional AI categorization.
  Groups share the review/export tools with a separate ledger and payer choice.
- **Capture on the go** — log expenses _without opening the app_: dictate to a
  **Siri Shortcut** or text a **WhatsApp** bot ("coffee 4.50", or even "McDonald's
  five dollars"). One authenticated ingest API powers both, with a natural-language
  parser (regex + a Haiku fallback), write-first + undo, and CSV reconciliation so
  captures never double-count. See [`docs/capture-api.md`](docs/capture-api.md).
- **Goals** — save toward things that matter (trips, emergency fund, …).
- **Bills** — keep upcoming bills and subscriptions in view.
- **Trends** — see spending over time and what's moving.

A public **marketing landing page** greets signed-out visitors at `/`; signed-in
users are sent straight to their dashboard. See
[`docs/landing-page.md`](docs/landing-page.md).

## Stack

- **App:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS
- **Data:** Drizzle ORM · `postgres.js` → Neon Postgres
- **Tests:** Vitest
- **Hosting:** Vercel (app) + Neon (database)

Money is handled as signed integer **cents** end to end; only `formatMoney()`
turns it into display strings.

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

To use a real database, copy `.env.example` to `.env.local`, fill in your Neon
connection strings, then:

```bash
npm run db:generate  # generate migrations from src/db/schema.ts
npm run db:migrate   # apply them
npm run db:seed      # load the sample dataset
```

## Project structure

```
src/
├── app/            # Next.js App Router — pages + /api routes
├── components/     # UI (app shell, tab bar, screens)
├── state/          # client state store
├── db/             # Drizzle schema, client, seed, import script
└── lib/            # types, formatting, domain logic (<domain>/{repository,dto,validation}); import/ pipeline
docs/               # design system, ER diagram, migrations runbook, CSV import
plans/              # design/implementation plans and roadmap
```

## Documentation

- [`AGENT.md`](AGENT.md) / [`CLAUDE.md`](CLAUDE.md) — the same standing rules for
  contributors and agents (identical copies, checked by `npm run lint`)
- [`docs/design-system.md`](docs/design-system.md) — Sprout design tokens & components
- [`docs/groups.md`](docs/groups.md) — group budgeting, permissions and accounting
- [`docs/menus-and-calendar.md`](docs/menus-and-calendar.md) — themed selectors and everyday calendar
- [`docs/er-diagram.md`](docs/er-diagram.md) — data model
- [`docs/database-migrations.md`](docs/database-migrations.md) — migration workflow
- [`docs/csv-import.md`](docs/csv-import.md) — CSV import pipeline (mapping, dedupe, AI categorization)
- [`docs/bank-sync.md`](docs/bank-sync.md) — optional bank sync through Plaid (in development)
- [`docs/merchant-logos.md`](docs/merchant-logos.md) — store logos on desktop transaction rows
- [`docs/feature-flags.md`](docs/feature-flags.md) — switching features on and off in the database
- [`docs/category-rules.md`](docs/category-rules.md) — category rules and learning from past transactions
- [`docs/capture-api.md`](docs/capture-api.md) — external capture API + Siri/WhatsApp channels
- [`docs/landing-page.md`](docs/landing-page.md) — public landing page + entry routing
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — Vercel + Neon deployment
- [`plans/`](plans/) — plans for upcoming work

## Releasing

Work happens on `develop`, and merging it into `main` deploys to production. Before
every merge into `main`, review [What’s new](docs/whats-new.md#review-before-every-merge-into-main)
and update its list if people would notice something that is missing.

## Scripts

| Script                                                               | Purpose                                          |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| `npm run dev`                                                        | Local dev server                                 |
| `npm run build` / `start`                                            | Production build / serve                         |
| `npm run lint`                                                       | ESLint + ES-compatibility check                  |
| `npm test`                                                           | Vitest unit tests                                |
| `npm run db:generate` / `db:migrate` / `db:seed`                     | Drizzle schema + Neon seed                       |
| `npm run db:import -- <csv> [--preset monarch\|--map f.json] [--ai]` | Import a CSV export ([docs](docs/csv-import.md)) |

Optional [Google sign-in](docs/google-sign-in.md) uses server-verified Google identities and Sprout sessions on web, mobile and PWA.
