# Home notes

Personal Home can open with one short, light-hearted line about the person's own
history: "Corner Bakery, 6 times in 30 days. At this point, ask for equity." The tone
mixes jokes about habits with praise for progress.
Groups have their own, edgier set; see [Groups](#groups).

## Rules

- **At most one a day.** The same note stays until midnight or until it is dismissed.
  Nothing appears when nothing is worth saying.
- **Facts only.** Notes describe recorded history. They never predict or suggest a pace.
- **Never about money trouble.** Over this month's budget, only milestones and logging
  streaks remain.
- **Never about private spending.** `sensitive.ts` leaves out health, debt, legal, tax,
  gifts, faith, alcohol, gambling and children by category, subcategory and merchant
  name, in English, French and Chinese. An uncategorized place is left out too. When in
  doubt, add a word: a missed joke costs nothing.
- **On the device.** The browser works out each note from transactions Home has already
  loaded. No AI or server sees the spending, matching the landing page's promise about what is
  sent to Anthropic.

## What it notices

`noteFacts` (`src/lib/home-notes/facts.ts`) returns every fact that holds today:

| Kind           | Holds when                                                          |
| -------------- | ------------------------------------------------------------------- |
| `milestone`    | 100 or 500 records, one year, or the first full month. Each once    |
| `away`         | 7+ days since this device opened Home, and nothing logged meanwhile |
| `budgetKept`   | Days 1–7, last month under budget with 8+ recorded days             |
| `budgetStreak` | Days 1–10, a category family under budget for 3+ finished months    |
| `totalDown`    | From day 7, $20 and 15% below last month through the same day       |
| `categoryDown` | The same for the top-level category with the largest drop           |
| `spot`         | 4+ visits to one place in 30 days                                   |
| `quiet`        | 3–14 full days without spending, and the person was around          |
| `streak`       | 5+ days in a row with something logged                              |

- "Down" also needs five expenses this month and a record in the last three days.
  Spending that was never logged is not a saving.
- "Around" means two Home visits, or another record, during the quiet days.
- Fixed costs such as rent are left out of category notes; they move with due dates.
- Spots count visits like the [Frequent spots](overview-dashboard.md) card below the note, but
  over the last 30 days, which the lines mention. The card follows the month, so its count can differ.
- Rows added from a group share don't count toward streaks or milestones.
- Budget notes compare each finished month with [its own budget](budget-tracking.md#amounts-by-month).
- Amounts are cents, rounded down to whole dollars, so praise never overstates.

## Groups

Group Home shows a note for active groups with two or more members. It uses the rules
above with its own lines (`homeNotes.groupLines`), chosen by `groupNoteFacts`
(`src/lib/home-notes/group-facts.ts`).

- **Teases the group, never a member.** Lines name no one and don't use who paid.
- **Same limits as Personal.** No private spending, and no spending jokes over budget.
- **No budget praise.** Group budgets are saved per month and Home has only this month's,
  so a note could congratulate a group on a budget it missed.
- **No welcome-back or first-month notes.** They are about one person's use of Sprout.
- Quiet-spell lines say "group spending", because members may be spending on their own.

Each group has its own history on each device, so members can see different lines.

## After an import

The first time the person opens Home after a CSV import, a toast jokes about that file:
"84 transactions sorted. 9 of them were Corner Bakery. We need to talk." Personal uses
`homeNotes.importLines`, groups the edgier `homeNotes.groupImportLines`. `importJoke`
(`src/lib/home-notes/import-joke.ts`) works it out on the device.

- **Only when everything is sorted.** It waits until each imported expense has a category,
  however that happened, and shows once per import.
- **Only the imported rows**, whatever their month. A place or category needs three of
  them, and a category also a quarter. Files under five rows get no joke.
- **Same limits as the notes.** Private spending is never named, nor are fixed costs. Over
  this month's budget, the joke is only about sorting. It never says who paid.
- **One joke at a time.** The toast takes the place of that day's note.
- **The Home on screen.** Phone and desktop Home are both mounted, so `HomeNote` takes
  `visible`; otherwise the hidden one would joke over the import screen.
- The rows wait in memory (`pending-import.ts`), never in browser storage. Reloading
  before returning to Home loses the joke. Receipt scans don't get one.

Turning off the daily note turns this off too.

## Choosing a line

`chooseNote` (`history.ts`) puts milestones and welcome-backs first. Other kinds take
turns, resting two days, and a line rests three weeks. The choice depends only on the
date, account and history because the phone and desktop layouts are both mounted.

`localStorage` keeps `sprout-home-notes:<user id>`, plus `:<group id>` for a group: visit dates, and which line names
were shown. It holds no places, categories or amounts. History is per device, so a phone
and a laptop can show different notes on one day.

## Adding or changing lines

The Personal lines are `homeNotes.lines` in `src/messages/*.json`; the group lines are
`homeNotes.groupLines`. Approved drafts (below) add to both. Add a key to all four
locales and to the matching `keys(...)` list in `facts.ts`. Write French and Chinese
jokes for their readers rather than translating word for word, and keep the same
placeholders. Say "than this time last month" in every comparison so it stays true.

## Drafting new lines with Claude

`npm run notes:ideas` asks Claude Haiku for new jokes in all four languages, so the notes
don't go stale. A monthly job does the same in production and opens a GitHub issue (below),
so running it by hand is optional. It needs `ANTHROPIC_API_KEY` in `.env.local` and costs
less than a cent.

- **No personal data.** The prompt holds blank templates ("{count} visits to {place}") and
  the lines Sprout already ships. The script never opens the database.
- **Checked by code.** `ideaProblem` (`src/lib/home-notes/ideas.ts`) rejects a draft with
  missing or extra placeholders, invented numbers, a sensitive topic, characters with a
  meaning in message syntax, or a comparison that doesn't say "than this time last month".
- **Approved by a person.** Drafts go to `.local/home-note-ideas.json`, which git ignores.
  Edit any wording, set `"approved": true` on the keepers, then run
  `npm run notes:ideas -- --apply`. That adds them to the four catalogs and to
  `src/lib/home-notes/extra-lines.json`. Unapproved drafts stay in the file, and later
  batches avoid repeating them. A French and a Chinese reader should check those versions.

Extra lines join the original ones for every fact of their kind. A joke that suits only
some categories still belongs in `facts.ts`.

### The monthly issue

On the 1st of each month `.github/workflows/monthly-jokes.yml` opens an issue with about 20
new jokes, assigned to the repository owner. It can also be started by hand from the
Actions tab. GitHub may start it late.

1. The workflow calls `/api/cron/joke-drafts?set=personal`, then `?set=group`, with the same
   `SPROUT_CRON_SECRET` and `SPROUT_APP_URL` as [notifications](push-notifications.md). Without
   them it does nothing. Production calls Claude with its own `ANTHROPIC_API_KEY`.
2. Each call drafts two jokes per topic. A longer answer runs past the 60-second limit,
   which is also why the two ledgers are separate calls. If either call fails twice more
   on retry, the workflow fails and no issue is opened.
3. Tick the jokes to keep. You can fix the English while you are there.
4. `npm run notes:ideas -- --issue=<number>` saves the ticked jokes as approved drafts. Fix
   their translations in `.local/home-note-ideas.json`, then run `-- --apply` as above.

The repository is public, so the issue holds joke templates only, and `--issue` accepts only
issues opened by the workflow. Nothing reaches the app until it is applied and released.

## Turning it off

Settings → Appearance → **Daily note on Home**. It is a device setting
(`sprout-home-notes`), like the edited-record highlight, and is on by default.
