# Notification bell

A bell shows recent news in both ledgers: beside the Sprout name in the desktop rail, and
left of the avatar on phones. A dot means something is unread. It opens a panel on desktop
and a dialog on phones, with two tabs: **Notifications**, always first, and
[**What’s new**](whats-new.md). The tabs stand in for the title. Each name stays on one line, and
the second moves below the first only when both cannot fit.

Each row has its icon on a filled tile (`feature-icon`, which opts out of the app-wide reset of
decorative icon backgrounds).

Notifications are grouped as Today, This week (the six days before) and Last 30 days, by the
person's own calendar days (`src/lib/inbox/sections.ts`). Push alerts are set up in Settings →
Notifications, not here.

## What it shows

| Kind         | Source                                            | Opens                     |
| ------------ | ------------------------------------------------- | ------------------------- |
| Announcement | `announcements`, written by hand in Neon          | Its `href`, if it has one |
| Group change | `group_activity`: records others added or deleted | The group's transactions  |
| Bank import  | `bank_transactions`, one line per sync            | Personal transactions     |

- The newest 50 items from the last 30 days.
- Group and bank lines use the wording and rules of the [push alerts](push-notifications.md),
  including no alert for edits or for history loaded when a bank is first connected. They
  don't need push to be on.
- Group changes appear from when the person joined, and never for the one who made them.
- Announcements from before someone signed up are not shown to them.

## Nothing is copied

`readInbox` (`src/lib/inbox/repository.ts`) works the list out each time. So news about a
record that was deleted, a group the person left, an archived group or a disconnected bank
goes away by itself, and no amounts are stored a second time.

Only two times are saved per person, in `inbox_progress`: read through and cleared through.
They cover all devices and only move forward. The browser sends the time of the newest item
it showed, so news that arrives meanwhile stays unread.

**Clear all** hides the list for good but deletes no records, so it asks for no confirmation.

## Behaviour

- Opening the bell marks what it shows as read. Those items keep their dot until it closes.
- Opening What’s new there counts as seeing the release, so its pop-up does not follow. A new
  release still gets the pop-up, and puts no dot on the bell.
- It asks for news when Sprout opens, when the person returns to it, and when the bell opens.
  There is no polling.
- Phone and desktop layouts are both mounted; only the visible one asks (`useInbox(shown)`).
- In a group, opening an item goes through the same leave check as the tabs. So does a What’s new link.

## Publishing an announcement

Use the SQL Editor in Neon, on the `main` branch for production:

```sql
insert into announcements (title, body, href, ends_at)
values ('Planned maintenance on Sunday',
        'Sprout will be read-only from 6 to 7 am.',
        null,
        '2027-01-10 07:00-05');
```

- `href` is a page of Sprout, such as `/trends`. Other sites are refused.
- `published_at` defaults to now; a later time schedules it. `ends_at` removes it early.
- French and Chinese go in `title_fr`, `body_fr`, `title_zh_hans`, `body_zh_hans`,
  `title_zh_hant` and `body_zh_hant`. A language missing its title or body shows English.
- Everyone sees it, so never include anything private. To take one back, delete its row.

A bell is easy to miss. For an outage, it is not enough by itself.
