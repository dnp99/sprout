# 041: Bank sync on the landing page

**Status:** draft wording for review. Publish it with phase 2 of
[bank sync](040-bank-sync-plaid.md), when the feature opens to everyone, together with the
updated privacy, security and deletion pages. Until then the page keeps saying "no bank
login", which stays true for visitors.

| Where                                        | Now                       | Proposed                                 |
| -------------------------------------------- | ------------------------- | ---------------------------------------- |
| Page description, last sentence (`page.tsx`) | Free, with no bank login. | Free, and connecting a bank is optional. |
| Under the buttons (`Hero.tsx`)               | Free, with no bank login. | Free. Connecting a bank is optional.     |
| Included today (`Details.tsx`)               | (none)                    | Automatic bank sync                      |

**A new way to add spending** (`WaysIn.tsx`), after "Import a bank file":

> **Connect your bank**
> Choose the accounts and a start date. Purchases arrive once your bank posts them.

The example shows "Maple Market, posted by your bank" becoming a Groceries record of $84.20.

**What happens to your data** (`Details.tsx`), replacing "No bank login":

> **Connecting a bank is up to you**
> Add spending yourself, import a file, or sign in to your bank through Plaid. Sprout never
> sees your bank password, and you can disconnect at any time.

**Questions** (`Details.tsx`), two new ones:

> **Do I have to connect my bank?**
> No. Everything else in Sprout works without it.

> **Which banks can I connect?**
> Canadian banks that Plaid supports, for accounts in Canadian dollars. Purchases can take a
> few days to appear, because Sprout waits until the bank posts them.

## Decide before publishing

- Whether bank sync is free, limited or part of Plus. The page says the core budget is free
  forever, while Plaid bills monthly for each connected bank.
- Publish a new What's new release at the same time ([how](../docs/whats-new.md)).
