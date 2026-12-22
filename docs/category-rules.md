# Category rules and learning

A **rule** is something a person decides. Everything else is **learned** from the
ledger's own transactions. Personal and groups share the order, the learning and
the Settings screen; each ledger only ever reads its own rules and records.

## How a category is chosen

Automatic categorization stops at the first step with an answer:

1. The category in the imported file, directly or through a preset's map.
2. A rule someone made for the merchant.
3. What the ledger usually chooses for that merchant.
4. AI, offered only that ledger's active categories.

No step creates a rule. An AI answer is saved on the transaction, which makes it
history for next time. A category picked by hand always stands.

`merchantCategorizer()` in [`history.ts`](../src/lib/rules/history.ts) is steps 2
and 3. Everything that categorizes automatically calls it:

|                    | Personal                       | Group                                             |
| ------------------ | ------------------------------ | ------------------------------------------------- |
| Import review      | `import/run.ts`                | `groups/import-review.ts`                         |
| Categorize with AI | `transactions/backlog.ts`      | `groups/ai-categorize.ts`                         |
| New records        | `ingest/resolve.ts` (captures) | `groups/entries.ts` (expenses without a category) |

## What counts as history

Merchants are compared by `normalizeMerchant()`: capitals, punctuation and store
numbers are ignored, but the whole name must match.

- The **last five** categorized expenses for the merchant are read, by day and
  then by when they were added.
- A category that **at least two thirds** of them share is the usual one. With no
  such category the merchant is mixed, so nothing is guessed and AI is asked.
- Income, refunds and voided entries don't count, nor do Personal records
  excluded from the budget or archived group categories.
- A group share copied into Personal doesn't count either: its category came from
  the group.

If every transaction for a merchant is deleted, it is forgotten and AI is asked
again.

## Settings → Categorization rules

[`CategoryRules`](../src/components/settings/rules/CategoryRules.tsx) is the whole
screen. `RulesPanel` and `GroupRulesPanel` only supply data and save actions.

- **Rules** are listed with search, edit in place and a confirmed delete. Deleting
  one never changes existing transactions.
- **Also recategorize existing** appears when a rule would change existing
  expenses, with the exact number. In a group it moves linked refunds too, sends
  saved splits back for review and is recorded in Activity as a bulk edit.
- **You now use …** appears when the last three choices for a merchant agree with
  each other but not with its rule. Update changes the rule only.
- **Learned from past transactions** is closed by default and read-only, apart
  from Make a rule. It is worked out on screen and never stored.

Every active group member can manage the group's rules. Archived groups show them
without controls that change anything.

## Import review

A small mark beside each category says where it came from: the file, a rule, past
choices or AI. A key above the list names the marks in use, because touch screens
have no tooltips. A category changed by hand loses its mark.

## Older automatic rules

Personal used to save a `merchant_rules` row with `source = 'ai'` for every
merchant it categorized. Those rows are now neither read, shown nor written; only
`manual` rows are. They are kept for one release so the change can be reverted,
then deleted (see [plan 039](../plans/039-smarter-category-rules.md)).
