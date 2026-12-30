# What’s new

Desktop and phones show a curated release announcement after sign-in/onboarding.
On desktop it replaces the automatic Install Sprout offer. Phones keep that offer
and show the announcement only once it is closed, since people on phones are often
the ones whose controls moved. Installation remains optional in Personal and Group Settings on every surface.
What’s new is also available after dismissal from Settings and from both account menus, where
it opens over the current page. Shorter news that needs no release goes in the
[notification bell](notification-bell.md).

## Release publishing

`src/lib/whats-new.ts` holds the current release version, calendar publication
date. Increment the integer version
only for meaningful user-facing releases, not every deployment. Update highlight
copy in all four `whatsNew` message catalogs. Links lead to implemented features.

Release 4 (December 30, 2026) covers the last two weeks in eight highlights:

| Highlight                                                                       | Opens                                                                            |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| New themes (Mono, Elegant)                                                      | [Appearance](appearance.md) over the current page, in place of the announcement  |
| [Bank sync](bank-sync.md)                                                       | The Accounts page                                                                |
| [Move a Personal purchase to a group](group-share-to-personal.md#move-to-group) | Personal Transactions, also from a group, because only Personal records can move |
| [Move several at once](group-share-to-personal.md#move-several-at-once)         | Personal Transactions                                                            |
| [The Trends page](trends-reports.md)                                            | Trends of the open ledger                                                        |
| [Notification bell](notification-bell.md)                                       | Nothing: the bell is on the page behind                                          |
| Emoji or line icons                                                             | [Appearance](appearance.md), as above                                            |
| Custom split for one group expense                                              | Nothing: it is set on the expense                                                |

Bank sync is still invite-only. People who can use it get the button; others read that it is
coming, with no button. The dialog asks `GET /api/bank-sync` before it opens. Someone invited
after dismissing it is not told again, so publish a new release when bank sync opens to everyone.

The authenticated shell waits three seconds, deferring while another
dialog, menu or the install offer is open or the document is hidden. It never opens before authentication
or onboarding is complete. The shared modal consumes ledger context and semantic
tokens for Vibrant/Cozy and light/dark, traps focus, restores focus on close, and
keeps content scrollable on short screens.

## Review before every merge into `main`

Merging into `main` deploys, so the list is reviewed each time, before the merge:

1. Compare `git log origin/main..develop` with the current entries.
2. Propose any change to the list for approval before editing it.
3. If the current version is already on `main`, a new announcement needs the next
   version number, or people who closed the last one never see it. If the version has not
   reached `main` yet, edit it in place. Correcting wording needs no new version.
4. Set `publishedOn` to the day it goes live, and update all four catalogs, the tests and the
   highlights table above.
5. Note the result in the release pull request, also when nothing changed.

## Account acknowledgement

`users.whats_new_seen_version` starts at zero. The app-facing User includes
`whatsNewSeenVersion`. Dismissing the announcement (Got it, close or Escape), or
following a highlight, PATCHes `/api/auth/me` with the current published version.
The server validates positive published integer versions and uses SQL `greatest`
to prevent an older tab from reducing a newer acknowledgement. No other profile
fields need to be included. Existing accounts receive the first release too.

An acknowledgement applies across devices when they next load or refresh their
account state. Already-open tabs are not synchronized in real time. Reopening
an already acknowledged release from Settings does not write again. Errors keep
the dialog open with retry feedback; links navigate only after acknowledgement
succeeds. An in-flight acknowledgement cannot replace a different signed-in
user’s store state. This uses account storage rather than localStorage, so
browser storage restrictions do not erase the preference.

Generated migration `0028_release_announcements` adds the defaulted column;
Vercel applies it through the existing deployment migration runner. No financial
records or PWA installation identity change.

Tests cover desktop install suppression without consuming the phone cooldown,
unseen/seen release gating, active-dialog deferral, replay, acknowledgement errors,
version validation, both bank sync messages, and where each highlight leads. Browser QA additionally verifies
cross-session persistence, themes, responsive sizing and real API writes.
