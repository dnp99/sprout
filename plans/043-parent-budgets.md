# 043: Parent budgets cover their subcategories

**Status:** approved; all steps built, not released · **Created:** 2026-12-29

## Problem

A parent category's budget only counts spending filed directly under the parent. Most spending is
filed under a subcategory, so the Budget page says the opposite of what happened:

- Shopping has a $300 budget, and $420 was spent on Gifts and Electronics. The page shows
  "Shopping (general): $300 left" and "Gifts: No budget".
- Nothing marks Shopping as over. Its heading reads "$300 budget · $420 spent" in plain grey, and the
  section's "N over budget" count leaves it out.
- Every subcategory without an amount offers **Set budget**, although its parent has one.

Groups have the same problem: the section's total is right, but its "(general)" row is not.

## Rule

**A parent's budget covers the parent and every subcategory without its own amount.** A subcategory
with its own amount is tracked separately, on top of the parent's.

| Case                                       | Parent shows                                         | Subcategory shows                                           |
| ------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------- |
| Only the parent has an amount              | Family spending against that amount                  | What was spent, no meter, no Set budget                     |
| Parent and some subcategories have amounts | Family spending against all of them together         | Its own meter if it has an amount, otherwise what was spent |
| Only subcategories have amounts            | What was spent and planned, without "left" or "over" | As today                                                    |
| Nobody has an amount                       | What was spent, one **Set budget**                   | What was spent                                              |

- **Amounts stay additive.** Dining $350 plus Takeout $200 is a $550 family, as the editor already
  adds them up. Nothing saved changes, and neither does "Allocated".
- **Status** uses today's limits: over above 100%, near from 75%.
- **One overspent subcategory** is red on its own row even when its family is within its total.
- **"N over budget"** counts each family that is over, plus overspent subcategories in families that
  are not, so one problem is never counted twice.
- **Spending filed on the parent itself** stays visible as "Shopping (general)", with no meter. The
  row is left out when nothing was filed there.
- Order stays over, near, no budget, then ok, by family. A category without subcategories is unchanged.

## Fixed and Flexible (Personal)

A family can be split today: a Fixed parent with Flexible subcategories puts the budget in one section
and the spending in the other. A covered subcategory will therefore sit in its **parent's** section,
because that is where its money is. One with its own amount, or whose parent has no amount, keeps its
own Fixed or Flexible setting.

This can change "Set aside for fixed" and "Free to use" for people with such a family. Trends keeps
using each category's own setting, so its Fixed / Flexible split can differ from Budget's.

## What stays the same

Saved budgets, the monthly limit, spent, left, allocated, Overview, Trends, exports and group splits.
There is no migration and no API change.

## How it is built

1. **One pure helper**, `src/lib/budget-family.ts`, takes the categories, amounts and spending and
   returns each family's budget, spending and status, and which subcategories are covered. It uses the
   existing `buildBudgetTree`. Nothing else works out coverage.
2. **Personal and Group view-models** (`budget-view.ts`, `groups/budget-view.ts`) and
   `budget-organize.ts` use it for rows, sections and the over count.
3. **Budget page** (`BudgetSection`, `BudgetRow`): family headings get a meter, "left" or "over" and,
   where needed, Set budget. In a group the section header already is the family heading, so only its
   rows change.
4. **Editor** (`BudgetAllocationList`, both ledgers): the parent's field is named "Shopping" instead
   of "Shopping (general)", with "Covers subcategories without their own amount" under it. An empty
   covered field shows "Covered".
5. **Category detail on phones** (`CategoryDetailPanel`): a covered subcategory says "Covered by
   Shopping" instead of "of $0". A parent shows its family's spending and transactions.
6. **Group rows** open Transactions as today. A parent's only row is "(general)", which shows what
   was filed on the parent itself, so it opens that category alone and the list adds up to the
   figure pressed. (The first draft also selected its subcategories, from before that row existed.)
7. **Home notes** (`home-notes/facts.ts`): the "within budget" streak uses family spending, so it
   cannot praise a parent that is over.
8. **Words** in all four languages, and docs: `budget-tracking.md`, plus `groups.md` where it
   describes budgets.

## Steps

Each is tested and shown before the next one starts.

1. Helper, both view-models and the Budget page, for Personal and Groups, on desktop and phone.
2. Editor wording.
3. Category detail, group row links and the Home note.

Steps 1 and 2 are released together, so the page and the editor never describe different rules.

## Checks

- **Unit:** every row of the table above; exactly 75%, 100% and one cent over; refunds; a covered
  subcategory across Fixed and Flexible; a missing or archived parent; uncategorized spending; no
  double counting. Section totals still add up to the month's spending.
- **Unchanged totals:** the summary card's spent, left and allocated match today's for the same data.
- **Screen:** Cozy, Elegant and Vibrant, light and dark, 320px and desktop, Personal and Groups, four
  languages, long names, and an archived group.

## Not included

- Condo fees and similar being Flexible by default, which also affects "Free to use".
- Saving a separate Personal budget for each month (now built in
  [044](044-budget-months-and-desktop.md)).
- Editing amounts in place on the Budget page.

## Decisions

1. A subcategory's own amount is added to the parent's, not taken out of it.
2. Desktop and Groups are included.
