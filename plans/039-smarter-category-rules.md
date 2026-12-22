# 039 — Smarter category rules

**Status:** steps 1 to 3 built · **Created:** 2026-12-22

## Problem

People report too many rules in Personal → Settings → Categorization rules.

- Every merchant that an import, a capture or "Categorize with AI" sorts is
  saved in `merchant_rules` as an `ai` row. One large import can add more than a
  hundred, and nothing ever removes them.
- The screen lists these next to the few rules a person made, so theirs are lost.
- Automatic rows go stale. They keep the category chosen on the day of the
  import, even after the person recategorizes that merchant or adds a better
  category. A later import then repeats the old answer.
- Only identical names match, so "Maple Market" and "Maple Market Online" become
  separate rows.

A bulk-delete button alone would treat the symptom: the next import would fill
the list again.

## Idea

**A rule is something a person decides. Everything else is learned from their
transactions.** Transactions already record which category each merchant got, and
they change when the person corrects one, so a second automatic copy adds only
clutter and stale answers.

**Personal and groups work the same way:** same order, same learning, same Settings
screen, on phone and desktop. Each ledger learns only from its own transactions;
a group's rules and history are shared by its members and never mix with anyone's
Personal ledger.

### How a category is chosen

The first step that has an answer wins:

1. A category in the imported file (unchanged).
2. **A rule the person made.** Always beats what follows.
3. **What they usually choose** for that merchant, read from their transactions.
4. AI, using their current categories. The answer is saved on the transaction,
   which makes it history for next time. No rule is created.

"Usually choose" means the last five categorized expenses for the merchant:

- at least two thirds share a category → use it;
- otherwise the merchant is mixed (a shop that sells everything) → go to AI, and
  mark the row for a check in import review.

Income, refunds, voided group entries and Personal records excluded from budget
don't count as history. Archived categories are never suggested.

### What differs today

|                                                  | Personal | Groups | After             |
| ------------------------------------------------ | -------- | ------ | ----------------- |
| AI answers saved as rules                        | Yes      | No     | No, in both       |
| Learns from transactions                         | No       | No     | Yes, in both      |
| Search the rules                                 | Yes      | No     | Yes, in both      |
| Rename a rule's merchant                         | No       | Yes    | Yes, in both      |
| Recategorize existing records when adding a rule | Optional | No     | Optional, in both |

In groups the last one goes through the existing bulk-edit safeguards (linked
refunds, saved splits, activity log). Archived groups stay view-only.

## What people see

- **Your rules:** only rules they made, with search, edit and delete.
- **Learned from your transactions:** one closed, read-only row with a count.
  Opened, it lists merchant → category with a **Make a rule** action. Nothing
  there needs tidying, because it is worked out rather than stored.
- **Out-of-date hint:** when the last three choices for a merchant all differ
  from its rule in the same way, the rule offers "You now use Travel · Update".
- **Import review:** the badge says why: From file, Your rule, Your history or AI.

## Steps

1. **Learn from history, in both ledgers.** One pure `merchantHistory()` helper
   in `lib/rules/history.ts` and one shared function for the order
   above, used everywhere a category is chosen automatically:
   - Personal: imports (`import/run.ts`), captures (`ingest/resolve.ts`) and the
     backlog (`transactions/backlog.ts`). These, and import review
     (`import/edited-rows.ts`), stop writing and reading `ai` rows.
   - Groups: import review (`groups/import-review.ts`), Categorize with AI
     (`groups/ai-categorize.ts`) and new expenses without a category
     (`groups/entries.ts`).
2. **One rules screen.** A shared component replaces `RulesPanel` and
   `GroupRulesPanel`, each ledger passing its own data and save actions. It has
   the rule list, the learned row, the hint and the review badge, on phone and
   desktop, in four languages.
3. **Keep Personal's old automatic rows as a fallback** (decided 2026-12-22,
   instead of deleting them). They answer only where there is no rule and no
   categorized expense, and are never listed, only found by search. Someone with
   hundreds loses nothing and has nothing to clean up.
4. **Optional: match longer names**, in both ledgers. A per-rule "Also match
   longer names" choice, off for existing rules; the longest match wins. Needs a
   migration.

Steps 1 and 2 ship together, so neither ledger is ahead of the other.

## Existing data

Steps 1 and 2 need no migration and delete nothing. Old `ai` rows are kept
(step 3), so reverting the code restores today's behaviour. Rules a person made or
edited are `manual` already and stay exactly as they are. No transaction changes
category.

One trade-off: a merchant whose transactions were all deleted is forgotten, so
AI is asked again if it returns.

## Checks

- Unit: the two-thirds rule, mixed merchants, fewer than five records, and
  excluded, income and refund rows left out.
- Integration: an import after a correction uses the corrected category; a
  person's rule beats history; imports, captures and the backlog add no rules; a
  merchant with history isn't sent to AI; one ledger never reads another's. Each
  case runs for Personal and for a group.
- UI: both ledgers, all appearances, 320px and desktop, no rules, many rules.

## Not included

- Rules by amount, date or note.
- Filling the category while typing a transaction. Phones already suggest the
  last category used for a merchant; a follow-up could use `merchantCategorizer()`
  on phone and desktop in both ledgers. It would not call AI. Agreed as the next step; not built yet.

## Decisions to confirm

1. Decided: keep the old automatic rows as a fallback (step 3).
2. Whether to build step 4. Recommended: wait and see if people still ask once
   steps 1 and 2 are live.
