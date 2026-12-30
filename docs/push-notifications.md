# Installed-app notifications

These are alerts on the device. The [notification bell](notification-bell.md) inside Sprout shows
group changes and bank imports to everyone, whether or not they turned these on.

Sprout offers three separate opt-ins in Personal and Group Settings:

- Transactions added or deleted by **other** active group members. Imports, copies
  and bulk deletes produce one alert for the batch. Edits, retries, settlements and the author's own saves
  do not generate another alert.
- A Sunday evening reminder to add transactions, due from **7 pm in the saved
  local timezone**. The browser's IANA timezone is saved with preferences and
  follows daylight saving. Save preferences again after changing timezone.

- New transactions from a connected bank, shown only to people with bank sync and off until
  chosen. See [Bank alerts](#bank-alerts).

Open installed Sprout, select the desired options, then press Enable
notifications. This click requests OS/browser permission; neither installation
nor sign-in requests permission automatically. Blocked permission must be changed
in device/browser settings. Disable on this device removes its server subscription
and browser subscription. Account preferences apply across devices; permission
and subscriptions are device/session specific. All consent UI uses theme tokens
and all four supported locales. Group notifications use the group name as their
title and show the recording member, action, amount and merchant in the body,
including on the lock screen. Notification presentation itself is controlled
by the OS and cannot use Sprout's visual theme.

For example: **Maple House** — “Alex added an expense of $23.95 at Maple Market.”
Income and refund records use their respective action labels. Imports and copies
produce one count-based summary per batch. The actor is the recording member,
not the selected payer. Names come from current account/group settings; amount,
merchant and type come from the current, non-voided ledger entry. Voided or
missing entries skip an "added" alert that has not yet been delivered, so a
record deleted straight away produces only its deletion alert. Blank
merchants omit the merchant phrase; long labels are bounded for push payloads.
Weekly reminder text is unchanged.

Deletions read “Alex deleted an expense of $23.95 at Maple Market.”, or “Alex
deleted 4 transactions.” for a batch. Their amount, merchant and type come from
the audit copy saved with the deletion (`detail.before`), because the ledger row is
already voided. Members who opted in before deletions were added receive them under
the same setting.

## Bank alerts

- One alert per sync, with counts only: “3 transactions were added. 1 needs a quick check.”
  The second part counts purchases waiting under “Check these”. Amounts and merchants are left
  out.
- Not counted: purchases matched to ones already in Sprout, corrections, and anything dated
  before the bank was connected. Loading history can take several syncs and is not news.
- It follows the purchase _posting_, which can be days after paying, because pending purchases
  are not synced.
- From 10 pm to 8 am in the saved time zone it waits until 8 am, since banks mostly post
  overnight. The hourly job then sends it.
- `queueBankActivity` runs inside the sync's transaction. The job's dedupe key holds the
  sync's time and the first day that counts, and `readBankNews` counts again at delivery, so
  something deleted meanwhile is not announced.

## Delivery and authorization

The additive schema in `src/db/notification-schema.ts` stores preferences, Web
Push subscriptions, and a durable per-device outbox. Subscription endpoints and
encryption credentials must be treated as secrets: never log them or return them
in account exports. Authenticated, same-origin APIs validate known push-provider
HTTPS endpoints and keys, limit devices, and derive account/session identity from
the HttpOnly cookie. Existing endpoint credentials are required to rebind a
browser subscription after an account change; registration is always explicit.

A new group activity event enqueues notifications in the **same database
transaction** as the save. Mutation replay therefore cannot add phantom alerts.
Next.js `after()` drains the queue after successful group writes; delivery failures
never undo financial writes. The scheduled endpoint retries pending work. Before
each send, delivery rechecks session expiry, consent and current group membership
and archive state. Revoking/logging out a session cascades its subscriptions and
jobs; deleting an account or group also removes related records. Expired push
endpoints (404/410) are removed automatically.

Workers lease jobs under PostgreSQL row locks, skip locked rows, and retry up to
five times with backoff. Push is **at least once**, not exactly once: a crash after
provider acceptance can repeat a send; a stable notification tag replaces the
previous OS notification. Weekly jobs are unique per device and local Sunday. Group details are resolved
from the committed audit event referenced by the existing outbox dedupe key, only
after recipient authorization; no duplicate financial payload or migration is needed.
Delivery batches are bounded at 100 per run, with ten concurrent network sends
and four-second timeouts. Old work expires after a day; records are cleaned after
30 days. A busy queue or delayed scheduler can delay alerts. Push provider/OS
acceptance is not proof that a person saw a message. Native installed-device
checks are still needed before rollout.

`public/push-sw.js` handles push display and click only. It has **no fetch
handler, caches, financial storage or background mutation queue**. Clicking opens
the group ledger or transactions. It focuses an existing matching page, otherwise
opens a new window so a draft in another window is not navigated away from.
Session/membership checks still apply when opening the destination.

## Deployment setup (required before live delivery)

1. Generate VAPID keys once with `npx web-push generate-vapid-keys --json`.
   Keep the private key private. Set Vercel server environment variables
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (a production
   contact URL or `mailto:` address). Never prefix private material with
   `NEXT_PUBLIC_`. Rotate keys only with a subscription migration plan.
2. Set a long random `CRON_SECRET` in Vercel. In GitHub repository Actions
   secrets, set `SPROUT_CRON_SECRET` to the **same** value. Set the repository
   Actions variable `SPROUT_APP_URL` to the canonical HTTPS production origin,
   without an authentication wall or redirect. Do not put the secret in a URL.
3. Deploy the generated Drizzle migration using the normal migration workflow.
   The production deployment also creates the hourly schedule in `vercel.json`
   (see [Scheduling](#scheduling)). Check it in Vercel under Observability → Schedules.
   `.github/workflows/notifications.yml` is the backup and needs scheduled Actions enabled.
   Missing GitHub configuration makes the workflow a no-op; missing VAPID keys
   disables subscription registration and delivery. Settings explains that the
   server needs configuration.
4. Test from an installed iOS/iPadOS PWA and supported Android/desktop PWA:
   permission accept/deny, two-member delivery, Sunday timezone/DST, logout,
   device revoke, membership removal, and tapping while another window has a draft.

## Scheduling

[Vercel Schedules](https://vercel.com/docs/schedules) calls `/api/cron/notifications`
every hour, using the `notifications` entry in `vercel.json`. It sends `CRON_SECRET` as a
bearer token, which the route checks.

- **Timing.** On the Hobby plan each run starts up to 15 minutes past the hour, so the
  weekly reminder normally goes out between 7:00 and 7:15 pm. In time zones offset by 30 or
  45 minutes it goes out later in that hour.
- **Late runs.** The reminder is eligible from 7 pm until local midnight, so a later run
  that evening catches up. After midnight it is skipped. There is no guaranteed delivery.
- **Why hourly.** Hobby allows a run every 15 minutes, but that would keep the Neon database
  awake all day.
- **Backup.** The GitHub workflow still calls the same endpoint. It was the only scheduler
  until December 2026, when it was found to run about three times a day instead of hourly and
  had a run in the reminder's window on only 3 of 8 Sundays. Both can run: jobs are unique
  per device and Sunday, and workers lease them.
- **Beta.** Vercel Schedules is in beta and does not retry a failed run; the next hour does.
  Schedules run on production only.

References: [Apple Web Push](https://webkit.org/blog/13878/),
[Web Push library](https://github.com/web-push-libs/web-push),
[Vercel Schedules limits](https://vercel.com/docs/schedules/limits), and
[GitHub scheduled workflow behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## Verification

Unit tests cover consent/input validation, provider URL restrictions, weekly
local dates and DST. `node scripts/test-groups-db.mjs notifications` migrates a
throwaway database and checks recipient exclusion, delivery-time authorization,
logout cascades, expired sessions/endpoints, and weekly deduplication with the
provider transport mocked. It never sends to real devices. Generated migrations
are tracked normally; do not hand-write SQL or use `drizzle-kit push`.
